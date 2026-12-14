import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

const _blue = Color(0xFF173B70);
const _apiBase = String.fromEnvironment('API_BASE_URL', defaultValue: '');

Uri _apiUri(String path) {
  if (_apiBase.trim().isEmpty) {
    throw const PortalApiException(503, 'EduMaster server address is not configured. Please install a correctly configured app or contact your school administrator.');
  }
  final uri = Uri.parse('$_apiBase$path');
  if (kReleaseMode && uri.scheme != 'https') {
    throw const PortalApiException(503, 'The EduMaster production server must use a secure HTTPS address.');
  }
  return uri;
}
const _storage = FlutterSecureStorage();

class EduMasterApp extends StatefulWidget {
  const EduMasterApp({super.key, this.forcedRole});
  final String? forcedRole;
  @override State<EduMasterApp> createState() => _EduMasterAppState();
}

class _EduMasterAppState extends State<EduMasterApp> {
  bool _urdu = false;
  @override Widget build(BuildContext context) => MaterialApp(
    title: 'EduMaster', debugShowCheckedModeBanner: false,
    locale: Locale(_urdu ? 'ur' : 'en'), supportedLocales: const [Locale('en'), Locale('ur')],
    localizationsDelegates: GlobalMaterialLocalizations.delegates,
    theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: _blue), useMaterial3: true, scaffoldBackgroundColor: const Color(0xFFF5F7FB), appBarTheme: const AppBarTheme(backgroundColor: Colors.white, foregroundColor: _blue, elevation: 0)),
    home: LoginScreen(forcedRole: widget.forcedRole, urdu: _urdu, onLanguage: () => setState(() => _urdu = !_urdu)),
  );
}

class PortalApiException implements Exception {
  const PortalApiException(this.statusCode, this.message);
  final int statusCode;
  final String message;
  @override String toString() => message;
}

class PortalApi {
  static bool isNetworkError(Object error) => error is SocketException || error is TimeoutException || error is http.ClientException || (error is PortalApiException && error.statusCode >= 500);

  Future<String> _cacheKey(String path) async {
    final owner = await _storage.read(key: 'portalCacheOwner') ?? 'default';
    final encodedPath = base64Url.encode(utf8.encode(path)).replaceAll('=', '');
    return 'portal_cache_${owner}_${encodedPath}';
  }

  Future<Map<String, dynamic>> login({required String school, required String role, required String identifier, required String code}) async {
    final response = await http.post(_apiUri('/auth/portal/login'), headers: {'Content-Type': 'application/json'}, body: jsonEncode({'schoolSlug': school.trim(), 'role': role, 'identifier': identifier.trim(), 'accessCode': code.trim().toUpperCase()})).timeout(const Duration(seconds: 20));
    final body = _decode(response);
    if (response.statusCode < 200 || response.statusCode >= 300) throw PortalApiException(response.statusCode, _message(body, 'Login failed. Check your school ID and access code.'));
    final owner = base64Url.encode(utf8.encode('${school.trim().toLowerCase()}|${role.toUpperCase()}|${identifier.trim().toLowerCase()}')).replaceAll('=', '');
    final previousOwner = await _storage.read(key: 'portalCacheOwner');
    if (previousOwner != owner) await _storage.deleteAll();
    await _storage.write(key: 'portalCacheOwner', value: owner);
    await _storage.write(key: 'accessToken', value: body['accessToken'] as String?);
    await _storage.write(key: 'portalRole', value: role);
    await _storage.write(key: 'displayName', value: body['displayName'] as String? ?? '');
    return body;
  }

  Future<Map<String, dynamic>> get(String path) async {
    final token = await _storage.read(key: 'accessToken');
    if (token == null || token.isEmpty) throw const PortalApiException(401, 'Please sign in again.');
    final response = await http.get(_apiUri(path), headers: {'Authorization': 'Bearer $token', 'Accept': 'application/json'}).timeout(const Duration(seconds: 8));
    final body = _decode(response);
    if (response.statusCode < 200 || response.statusCode >= 300) throw PortalApiException(response.statusCode, _message(body, 'Unable to load your information.'));
    return body;
  }

  Future<List<dynamic>> getList(String path) async {
    final token = await _storage.read(key: 'accessToken');
    if (token == null || token.isEmpty) throw const PortalApiException(401, 'Please sign in again.');
    final response = await http.get(_apiUri(path), headers: {'Authorization': 'Bearer $token', 'Accept': 'application/json'}).timeout(const Duration(seconds: 8));
    final value = jsonDecode(response.body);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      final body = value is Map<String, dynamic> ? value : <String, dynamic>{};
      throw PortalApiException(response.statusCode, _message(body, 'Unable to load information.'));
    }
    if (value is List) return value;
    throw Exception('Unexpected response from the server.');
  }

  Future<Map<String, dynamic>> getCached(String path) async {
    try {
      final data = await get(path);
      final savedAt = DateTime.now().toUtc().toIso8601String();
      await _storage.write(key: await _cacheKey(path), value: jsonEncode({'data': data, 'savedAt': savedAt}));
      return {...data, '_offlineCache': false, '_cacheUpdatedAt': savedAt};
    } catch (error) {
      if (!isNetworkError(error)) rethrow;
      final raw = await _storage.read(key: await _cacheKey(path));
      if (raw == null) rethrow;
      try {
        final cached = jsonDecode(raw) as Map<String, dynamic>;
        final savedAt = DateTime.tryParse(cached['savedAt']?.toString() ?? '');
        if (savedAt == null || DateTime.now().toUtc().difference(savedAt.toUtc()) > const Duration(days: 7)) throw error;
        final data = Map<String, dynamic>.from(cached['data'] as Map);
        return {...data, '_offlineCache': true, '_cacheUpdatedAt': savedAt.toIso8601String()};
      } catch (_) { throw error; }
    }
  }

  Future<Map<String, dynamic>> getListCached(String path) async {
    try {
      final data = await getList(path);
      final savedAt = DateTime.now().toUtc().toIso8601String();
      await _storage.write(key: await _cacheKey(path), value: jsonEncode({'data': data, 'savedAt': savedAt}));
      return {'items': data, '_offlineCache': false, '_cacheUpdatedAt': savedAt};
    } catch (error) {
      if (!isNetworkError(error)) rethrow;
      final raw = await _storage.read(key: await _cacheKey(path));
      if (raw == null) rethrow;
      try {
        final cached = jsonDecode(raw) as Map<String, dynamic>;
        final savedAt = DateTime.tryParse(cached['savedAt']?.toString() ?? '');
        if (savedAt == null || DateTime.now().toUtc().difference(savedAt.toUtc()) > const Duration(days: 7)) throw error;
        final items = cached['data'] as List;
        return {'items': items, '_offlineCache': true, '_cacheUpdatedAt': savedAt.toIso8601String()};
      } catch (_) { throw error; }
    }
  }

  Future<void> queuePendingHomework(String homeworkId, String responseText) async {
    final raw = await _storage.read(key: 'pendingHomeworkQueue');
    List<dynamic> queue = <dynamic>[];
    if (raw != null) { try { queue = jsonDecode(raw) as List; } catch (_) { queue = <dynamic>[]; } }
    queue.removeWhere((item) => item is Map && item['homeworkId'] == homeworkId);
    queue.add({'homeworkId': homeworkId, 'responseText': responseText, 'queuedAt': DateTime.now().toUtc().toIso8601String()});
    await _storage.write(key: 'pendingHomeworkQueue', value: jsonEncode(queue));
  }

  Future<int> pendingHomeworkCount() async {
    final raw = await _storage.read(key: 'pendingHomeworkQueue');
    if (raw == null) return 0;
    try { return (jsonDecode(raw) as List).length; } catch (_) { return 0; }
  }

  Future<int> syncPendingHomework() async {
    final raw = await _storage.read(key: 'pendingHomeworkQueue');
    if (raw == null) return 0;
    List<Map<String, dynamic>> queue;
    try { queue = (jsonDecode(raw) as List).map((item) => Map<String, dynamic>.from(item as Map)).toList(); }
    catch (_) { await _storage.delete(key: 'pendingHomeworkQueue'); return 0; }
    final remaining = <Map<String, dynamic>>[];
    var synced = 0;
    for (var index = 0; index < queue.length; index++) {
      final item = queue[index];
      try {
        await post('/portal/student/homework/${Uri.encodeComponent(item['homeworkId'].toString())}/submit', {'responseText': item['responseText']});
        synced++;
      } catch (error) {
        remaining.add(item);
        if (isNetworkError(error)) {
          remaining.addAll(queue.skip(index + 1));
          break;
        }
      }
    }
    await _storage.write(key: 'pendingHomeworkQueue', value: jsonEncode(remaining));
    return synced;
  }

  Future<void> queuePendingAttendance(Map<String, dynamic> payload) async {
    final raw = await _storage.read(key: 'pendingAttendanceQueue');
    List<dynamic> queue = <dynamic>[];
    if (raw != null) { try { queue = jsonDecode(raw) as List; } catch (_) { queue = <dynamic>[]; } }
    queue.removeWhere((item) => item is Map && item['studentId'] == payload['studentId'] && item['attendanceDate'] == payload['attendanceDate']);
    queue.add({...payload, 'queuedAt': DateTime.now().toUtc().toIso8601String()});
    await _storage.write(key: 'pendingAttendanceQueue', value: jsonEncode(queue));
  }

  Future<int> pendingAttendanceCount() async {
    final raw = await _storage.read(key: 'pendingAttendanceQueue');
    if (raw == null) return 0;
    try { return (jsonDecode(raw) as List).length; } catch (_) { return 0; }
  }

  Future<int> syncPendingAttendance() async {
    final raw = await _storage.read(key: 'pendingAttendanceQueue');
    if (raw == null) return 0;
    List<Map<String, dynamic>> queue;
    try { queue = (jsonDecode(raw) as List).map((item) => Map<String, dynamic>.from(item as Map)).toList(); }
    catch (_) { await _storage.delete(key: 'pendingAttendanceQueue'); return 0; }
    final remaining = <Map<String, dynamic>>[];
    var synced = 0;
    for (var index = 0; index < queue.length; index++) {
      final item = queue[index];
      try {
        await post('/portal/teacher/attendance', {'studentId': item['studentId'], 'attendanceDate': item['attendanceDate'], 'status': item['status']});
        synced++;
      } catch (error) {
        remaining.add(item);
        if (isNetworkError(error)) { remaining.addAll(queue.skip(index + 1)); break; }
      }
    }
    await _storage.write(key: 'pendingAttendanceQueue', value: jsonEncode(remaining));
    return synced;
  }

  Future<Map<String, dynamic>> post(String path, Map<String, dynamic> payload) async {
    final token = await _storage.read(key: 'accessToken');
    if (token == null || token.isEmpty) throw const PortalApiException(401, 'Please sign in again.');
    final response = await http.post(_apiUri(path), headers: {'Authorization': 'Bearer $token', 'Content-Type': 'application/json'}, body: jsonEncode(payload)).timeout(const Duration(seconds: 8));
    final body = _decode(response);
    if (response.statusCode < 200 || response.statusCode >= 300) throw PortalApiException(response.statusCode, _message(body, 'Unable to save your information.'));
    return body;
  }

  Future<void> logout() async { await _storage.delete(key: 'accessToken'); await _storage.delete(key: 'portalRole'); await _storage.delete(key: 'displayName'); }
}
Map<String, dynamic> _decode(http.Response response) {
  final value = jsonDecode(response.body);
  if (value is Map<String, dynamic>) return value;
  throw Exception('Unexpected response from the server.');
}
String _message(Map<String, dynamic> body, String fallback) { final value = body['message']; return value is String ? value : value is List ? value.join(', ') : fallback; }

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, this.forcedRole, required this.urdu, required this.onLanguage});
  final String? forcedRole; final bool urdu; final VoidCallback onLanguage;
  @override State<LoginScreen> createState() => _LoginScreenState();
}
class _LoginScreenState extends State<LoginScreen> {
  final _form = GlobalKey<FormState>(); final _school = TextEditingController(); final _identifier = TextEditingController(); final _code = TextEditingController();
  String _role = 'STUDENT'; bool _busy = false; String? _error;
  bool get ur => widget.urdu;
  @override void initState() { super.initState(); _role = widget.forcedRole ?? 'STUDENT'; }
  @override void dispose() { _school.dispose(); _identifier.dispose(); _code.dispose(); super.dispose(); }
  String label(String en, String urdu) => ur ? urdu : en;
  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    setState(() { _busy = true; _error = null; });
    try {
      await PortalApi().login(school: _school.text, role: _role, identifier: _identifier.text, code: _code.text);
      if (!mounted) return;
      Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => PortalHome(role: _role, urdu: ur, onLanguage: widget.onLanguage)));
    } catch (e) { if (mounted) setState(() => _error = e.toString().replaceFirst('Exception: ', '')); }
    finally { if (mounted) setState(() => _busy = false); }
  }
  @override Widget build(BuildContext context) => Directionality(textDirection: ur ? TextDirection.rtl : TextDirection.ltr, child: Scaffold(
    appBar: AppBar(title: const Text('EduMaster'), actions: [TextButton(onPressed: widget.onLanguage, child: Text(label('اردو', 'English')))]),
    body: Center(child: SingleChildScrollView(padding: const EdgeInsets.all(22), child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 460), child: Card(elevation: 1, child: Padding(padding: const EdgeInsets.all(22), child: Form(key: _form, child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      const Icon(Icons.school_rounded, color: _blue, size: 54), const SizedBox(height: 12),
      Text(label('Welcome to EduMaster', 'ایڈیو ماسٹر میں خوش آمدید'), textAlign: TextAlign.center, style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.bold, color: _blue)),
      const SizedBox(height: 6), Text(label('Secure access for your school community', 'اپنے اسکول کے لیے محفوظ لاگ اِن'), textAlign: TextAlign.center, style: const TextStyle(color: Colors.black54)), const SizedBox(height: 24),
      if (widget.forcedRole == null) DropdownButtonFormField<String>(value: _role, decoration: InputDecoration(labelText: label('I am a', 'میں ہوں'), border: const OutlineInputBorder()), items: [DropdownMenuItem(value: 'STUDENT', child: Text(label('Student', 'طالب علم'))), DropdownMenuItem(value: 'TEACHER', child: Text(label('Teacher', 'استاد'))), DropdownMenuItem(value: 'PARENT', child: Text(label('Parent / Guardian', 'والدین / سرپرست')))], onChanged: (v) => setState(() => _role = v ?? 'STUDENT'))
      else Chip(avatar: Icon(_roleIcon(_role)), label: Text(_role == 'TEACHER' ? label('Teacher Portal', 'استاد پورٹل') : _role == 'PARENT' ? label('Parent Portal', 'والدین پورٹل') : label('Student Portal', 'طالب علم پورٹل'))),
      const SizedBox(height: 14), TextFormField(controller: _school, decoration: InputDecoration(labelText: label('School code / URL name', 'اسکول کوڈ / نام'), border: const OutlineInputBorder(), prefixIcon: const Icon(Icons.apartment)), validator: (v) => (v == null || v.trim().length < 2) ? label('Enter your school code', 'اسکول کوڈ درج کریں') : null),
      const SizedBox(height: 14), TextFormField(controller: _identifier, decoration: InputDecoration(labelText: _role == 'TEACHER' ? label('Teacher ID', 'استاد آئی ڈی') : _role == 'PARENT' ? label('Parent ID / registered mobile', 'والدین آئی ڈی / رجسٹرڈ موبائل') : label('Student ID / Roll number', 'طالب علم آئی ڈی / رول نمبر'), border: const OutlineInputBorder(), prefixIcon: const Icon(Icons.badge_outlined)), validator: (v) => (v == null || v.trim().length < 2) ? label('Enter your ID', 'اپنی آئی ڈی درج کریں') : null),
      const SizedBox(height: 14), TextFormField(controller: _code, obscureText: true, textCapitalization: TextCapitalization.characters, inputFormatters: [FilteringTextInputFormatter.allow(RegExp('[A-Za-z0-9]')), LengthLimitingTextInputFormatter(12)], decoration: InputDecoration(labelText: label('Access code from school admin', 'اسکول ایڈمن کا دیا ہوا کوڈ'), border: const OutlineInputBorder(), prefixIcon: const Icon(Icons.lock_outline)), validator: (v) => (v == null || v.length < 8) ? label('Enter your 8–12 character code', '8 سے 12 حروف کا کوڈ درج کریں') : null),
      if (_error != null) ...[const SizedBox(height: 12), Text(_error!, style: const TextStyle(color: Colors.red), textAlign: TextAlign.center)], const SizedBox(height: 20),
      FilledButton.icon(onPressed: _busy ? null : _submit, icon: _busy ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.login), label: Text(_busy ? label('Signing in…', 'لاگ اِن ہو رہا ہے…') : label('Sign in securely', 'محفوظ لاگ اِن'))),
      const SizedBox(height: 12), Text(label('Your access code is issued individually by your school. Never share it.', 'آپ کا کوڈ اسکول الگ سے جاری کرتا ہے۔ اسے کسی کے ساتھ شیئر نہ کریں۔'), textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colors.black54)),
    ])))))))));
  }

IconData _roleIcon(String role) => role == 'TEACHER' ? Icons.co_present : role == 'PARENT' ? Icons.family_restroom : Icons.school;

class PortalHome extends StatefulWidget {
  const PortalHome({super.key, required this.role, required this.urdu, required this.onLanguage});
  final String role; final bool urdu; final VoidCallback onLanguage;
  @override State<PortalHome> createState() => _PortalHomeState();
}
class _PortalHomeState extends State<PortalHome> {
  bool _loading = true; bool _localUrdu = false; bool _offline = false; String? _error; String? _syncMessage; Map<String, dynamic> _profile = {}; Map<String, dynamic> _branding = {}; Map<String, dynamic> _data = {}; List<dynamic> _notifications = []; List<dynamic> _announcements = []; List<dynamic> _dashboardWidgets = []; int _unreadNotifications = 0; int _pendingHomeworkCount = 0; int _pendingAttendanceCount = 0;
  bool get ur => _localUrdu; String tr(String en, String urdu) => ur ? urdu : en;
  String get _endpoint => widget.role == 'TEACHER' ? '/portal/teacher/workspace' : widget.role == 'PARENT' ? '/portal/parent/children' : '/portal/student/overview';
  String get _title => widget.role == 'TEACHER' ? tr('Teacher workspace', 'استاد کا پورٹل') : widget.role == 'PARENT' ? tr('Parent dashboard', 'والدین کا پورٹل') : tr('Student dashboard', 'طالب علم کا پورٹل');
  @override void initState() { super.initState(); _localUrdu = widget.urdu; _load(); }
  Future<void> _load() async {
    setState(() { _loading = true; _error = null; });
    try {
      final api = PortalApi();
      final syncedHomework = widget.role == 'STUDENT' ? await api.syncPendingHomework() : 0;
      final syncedAttendance = widget.role == 'TEACHER' ? await api.syncPendingAttendance() : 0;
      final profileFuture = api.getCached('/portal/me');
      final brandingFuture = api.getCached('/portal/school-branding');
      final dataFuture = api.getCached(_endpoint);
      final extraFuture = widget.role == 'STUDENT'
          ? api.getCached('/portal/student/learning')
          : widget.role == 'TEACHER'
              ? api.getCached('/portal/teacher/profile')
              : Future<Map<String, dynamic>>.value({});
      final notificationsFuture = widget.role == 'STUDENT' || widget.role == 'PARENT' || widget.role == 'TEACHER'
          ? api.getCached('/portal/notifications')
          : Future<Map<String, dynamic>>.value({});
      final announcementsFuture = api.getListCached('/portal/announcements').catchError((_) => <String, dynamic>{'items': <dynamic>[], '_offlineCache': false});
      final dashboardFuture = api.get('/portal/experience-config/dashboards').catchError((_) => <String, dynamic>{'items': <dynamic>[]});
      final results = await Future.wait<dynamic>([profileFuture, brandingFuture, dataFuture, extraFuture, notificationsFuture, announcementsFuture, dashboardFuture]);
      final profile = results[0] as Map<String, dynamic>;
      final branding = results[1] as Map<String, dynamic>;
      final data = results[2] as Map<String, dynamic>;
      final extra = results[3] as Map<String, dynamic>;
      final notificationData = results[4] as Map<String, dynamic>;
      final announcementData = results[5] as Map<String, dynamic>;
      final dashboardData = results[6] as Map<String, dynamic>;
      final offline = profile['_offlineCache'] == true || data['_offlineCache'] == true || extra['_offlineCache'] == true || notificationData['_offlineCache'] == true || announcementData['_offlineCache'] == true;
      final pending = await api.pendingHomeworkCount();
      final pendingAttendance = await api.pendingAttendanceCount();
      if (!mounted) return;
      setState(() {
        _profile = profile;
        _branding = branding;
        _data = {...data, if (widget.role == 'STUDENT' && extra.isNotEmpty) 'learning': extra, if (widget.role == 'TEACHER' && extra.isNotEmpty) 'teacherProfile': extra};
        _notifications = (notificationData['items'] as List?) ?? [];
        _announcements = (announcementData['items'] as List?) ?? [];
        _dashboardWidgets = (dashboardData['items'] as List?) ?? [];
        _unreadNotifications = (notificationData['unreadCount'] as num?)?.toInt() ?? 0;
        _offline = offline;
        _pendingHomeworkCount = pending;
        _pendingAttendanceCount = pendingAttendance;
        final syncMessages = <String>[];
        if (syncedHomework > 0) syncMessages.add(tr('$syncedHomework pending homework submission(s) synced.', '$syncedHomework زیرِ التوا ہوم ورک جمع ہو گیا۔'));
        if (syncedAttendance > 0) syncMessages.add(tr('$syncedAttendance attendance record(s) synced.', '$syncedAttendance حاضری کے ریکارڈ محفوظ ہو گئے۔'));
        _syncMessage = syncMessages.isEmpty ? null : syncMessages.join(' ');
        _loading = false;
      });
    } catch (e) { if (mounted) setState(() { _error = e.toString().replaceFirst('Exception: ', ''); _loading = false; }); }
  }
  bool _dashboardEnabled(String key) { if (_dashboardWidgets.isEmpty) return true; final matches = _dashboardWidgets.where((entry) => entry is Map && entry['key'] == key).toList(); return matches.isEmpty || matches.first['enabled'] != false; }
    Future<void> _logout() async { await PortalApi().logout(); if (!mounted) return; Navigator.of(context).pushAndRemoveUntil(MaterialPageRoute(builder: (_) => LoginScreen(forcedRole: widget.role, urdu: ur, onLanguage: widget.onLanguage)), (_) => false); }
  @override Widget build(BuildContext context) => Directionality(textDirection: ur ? TextDirection.rtl : TextDirection.ltr, child: Scaffold(
    appBar: AppBar(title: Row(mainAxisSize: MainAxisSize.min, children: [if ((_branding['logoDataUrl']?.toString() ?? '').startsWith('data:image/')) Padding(padding: const EdgeInsets.only(right: 8), child: ClipRRect(borderRadius: BorderRadius.circular(6), child: Image.memory(base64Decode(_branding['logoDataUrl'].toString().split(',').last), width: 30, height: 30, fit: BoxFit.cover, errorBuilder: (_, __, ___) => const Icon(Icons.school_outlined, size: 24)))), Flexible(child: Text(_branding['name']?.toString().isNotEmpty == true ? _branding['name'].toString() : _title, overflow: TextOverflow.ellipsis))]), actions: [IconButton(tooltip: tr('Refresh and sync pending work', 'تازہ کریں اور زیرِ التوا کام جمع کریں'), onPressed: _load, icon: Icon((_pendingHomeworkCount > 0 || _pendingAttendanceCount > 0) ? Icons.cloud_sync_outlined : Icons.refresh)), PopupMenuButton<String>(onSelected: (v) { if (v == 'logout') _logout(); if (v == 'language') setState(() => _localUrdu = !_localUrdu); }, itemBuilder: (_) => [PopupMenuItem(value: 'language', child: Text(tr('اردو / English', 'English / اردو'))), PopupMenuItem(value: 'logout', child: Text(tr('Sign out', 'لاگ آؤٹ')))])]),
    body: _loading ? const Center(child: CircularProgressIndicator()) : _error != null ? _ErrorView(message: _error!, retry: _load) : RefreshIndicator(onRefresh: _load, child: ListView(padding: const EdgeInsets.all(16), children: [
      _WelcomeCard(name: (_profile['displayName'] ?? tr('Welcome', 'خوش آمدید')).toString(), role: widget.role), const SizedBox(height: 16),
      if (_offline) _Notice(text: tr('Offline mode: showing your securely cached data. Reconnect and tap refresh to sync.', 'آف لائن موڈ: محفوظ شدہ معلومات دکھائی جا رہی ہیں۔ انٹرنیٹ بحال ہونے پر ریفریش کریں۔')),
      if (_pendingHomeworkCount > 0) _Notice(text: tr('$_pendingHomeworkCount homework submission(s) are waiting to sync.', '$_pendingHomeworkCount ہوم ورک جواب انٹرنیٹ ملنے پر جمع ہوں گے۔')),
      if (_pendingAttendanceCount > 0) _Notice(text: tr('$_pendingAttendanceCount attendance record(s) are waiting to sync.', '$_pendingAttendanceCount حاضری کے ریکارڈ انٹرنیٹ ملنے پر محفوظ ہوں گے۔')),
      if (_syncMessage != null) _Notice(text: _syncMessage!),
      if (_announcements.isNotEmpty && _dashboardEnabled('announcements')) _announcementsContent(),
      if ((widget.role == 'STUDENT' || widget.role == 'PARENT' || widget.role == 'TEACHER') && _dashboardEnabled('notifications')) _notificationsContent(),
      if (widget.role == 'STUDENT' && _dashboardEnabled('student_overview')) _studentContent(),
      if (widget.role == 'TEACHER' && _dashboardEnabled('teacher_workspace')) _teacherContent(),
      if (widget.role == 'PARENT' && _dashboardEnabled('parent_children')) _parentContent(),
      const SizedBox(height: 24), Center(child: Text('EduMaster · ${tr('School & College Management', 'اسکول اور کالج مینجمنٹ')}', style: const TextStyle(color: Colors.black45))),
    ]))));
  Widget _announcementsContent() => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
    _SectionTitle(tr('School announcements', 'اسکول کے اعلانات')),
    ..._announcements.take(10).map((entry) {
      final item = Map<String, dynamic>.from(entry as Map);
      final className = (item['schoolClass'] as Map?)?['name']?.toString();
      final body = item['body']?.toString() ?? '';
      final audience = item['audience']?.toString() ?? '';
      final audienceLabel = className == null ? audience : '$className · $audience';
      final publishedAt = item['publishedAt']?.toString() ?? '';
      return Card(child: ListTile(
        leading: const Icon(Icons.campaign_outlined, color: _blue),
        title: Text(item['title']?.toString() ?? tr('Announcement', 'اعلان'), style: const TextStyle(fontWeight: FontWeight.w700)),
        subtitle: Text('$body\n$audienceLabel\n$publishedAt'),
        isThreeLine: true,
      ));
    }),
    const SizedBox(height: 10),
  ]);

  Widget _notificationsContent() => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
    Row(children: [Expanded(child: _SectionTitle(tr('Notifications', 'اطلاعات'))), if (_unreadNotifications > 0) TextButton(onPressed: _markAllNotificationsRead, child: Text(tr('Mark all read', 'سب کو پڑھا ہوا کریں')))]),
    Card(child: Padding(padding: const EdgeInsets.all(12), child: Column(children: [
      Row(children: [const Icon(Icons.notifications_active_outlined, color: _blue), const SizedBox(width: 8), Text('$_unreadNotifications ${tr('unread', 'غیر پڑھے ہوئے')}', style: const TextStyle(fontWeight: FontWeight.w600))]),
      if (_notifications.isEmpty) Padding(padding: const EdgeInsets.all(12), child: Text(tr('No notifications yet.', 'ابھی کوئی اطلاع موجود نہیں۔'))),
      ..._notifications.take(10).map((entry) { final item = Map<String, dynamic>.from(entry as Map); final isUnread = item['readAt'] == null; return ListTile(contentPadding: EdgeInsets.zero, leading: Icon(isUnread ? Icons.mark_email_unread_outlined : Icons.drafts_outlined, color: isUnread ? _blue : Colors.grey), title: Text(item['title']?.toString() ?? tr('Notification', 'اطلاع'), style: TextStyle(fontWeight: isUnread ? FontWeight.bold : FontWeight.normal)), subtitle: Text('${item['message'] ?? ''}\n${item['createdAt'] ?? ''}'), isThreeLine: true, trailing: isUnread ? IconButton(tooltip: tr('Mark read', 'پڑھا ہوا کریں'), icon: const Icon(Icons.done), onPressed: () => _markNotificationRead(item['id'].toString())) : null); }),
    ]))), const SizedBox(height: 12),
  ]);

  Future<void> _markNotificationRead(String id) async {
    try { await PortalApi().post('/portal/notifications/$id/read', {}); await _load(); }
    catch (e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString().replaceFirst('Exception: ', '')))); }
  }

  Future<void> _markAllNotificationsRead() async {
    try { await PortalApi().post('/portal/notifications/read-all', {}); await _load(); }
    catch (e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString().replaceFirst('Exception: ', '')))); }
  }

  Widget _transportCard(Map<String, dynamic> assignment) {
    final vehicle = Map<String, dynamic>.from(assignment['vehicle'] as Map? ?? {});
    final route = Map<String, dynamic>.from(vehicle['route'] as Map? ?? {});
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [const Icon(Icons.directions_bus_outlined, color: _blue), const SizedBox(width: 8), Text(tr('My school transport', 'میری اسکول ٹرانسپورٹ'), style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16))]),
          const SizedBox(height: 8),
          Text('${tr('Route', 'روٹ')}: ${route['name'] ?? '—'}'),
          Text('${tr('Vehicle', 'گاڑی')}: ${vehicle['vehicleNo'] ?? '—'} · ${vehicle['registrationNo'] ?? ''}'),
          Text('${tr('Pickup point', 'پک اپ پوائنٹ')}: ${assignment['pickupPoint'] ?? '—'}'),
          Text('${tr('Driver', 'ڈرائیور')}: ${vehicle['driverName'] ?? '—'} · ${vehicle['driverPhone'] ?? ''}'),
          Text('${tr('Monthly fee', 'ماہانہ فیس')}: PKR ${assignment['monthlyFee'] ?? '0'}'),
          Text('${tr('Start date', 'آغاز')}: ${assignment['startDate'] ?? '—'}'),
        ]),
      ),
    );
  }

  Widget _studentContent() {
    final learning = (_data['learning'] as Map<String, dynamic>?) ?? {};
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      _SectionTitle(tr('My academic profile', 'میرا تعلیمی پروفائل')),
      _InfoCard(items: {'Admission number': _data['admissionNo'], 'Name': '${_data['firstName'] ?? ''} ${_data['lastName'] ?? ''}', 'Class': (_data['schoolClass'] as Map?)?['name']}),
      if (_data['transportAssignment'] is Map && (_data['transportAssignment'] as Map)['isActive'] == true) _transportCard(Map<String, dynamic>.from(_data['transportAssignment'] as Map)),
      _SectionTitle(tr('Timetable', 'ٹائم ٹیبل')), _JsonList(items: learning['timetable'], empty: tr('No timetable published yet.', 'ابھی ٹائم ٹیبل موجود نہیں۔'), title: (m) => '${m['subject']?['name'] ?? 'Class'} · ${m['startsAt'] ?? ''}', subtitle: (m) => '${m['teacher']?['firstName'] ?? ''} ${m['teacher']?['lastName'] ?? ''}  ${m['room'] ?? ''}'),
      _SectionTitle(tr('Homework', 'ہوم ورک')),
      if ((learning['homework'] as List? ?? []).isEmpty) Text(tr('No homework assigned.', 'کوئی ہوم ورک نہیں دیا گیا۔')),
      for (final item in (learning['homework'] as List? ?? [])) _homeworkCard(Map<String, dynamic>.from(item as Map)),
      _SectionTitle(tr('Exam results', 'امتحانی نتائج')), _JsonList(items: learning['results'], empty: tr('No results published yet.', 'ابھی نتائج جاری نہیں ہوئے۔'), title: (m) => '${m['exam']?['title'] ?? 'Exam'} · ${m['exam']?['subject']?['name'] ?? ''} · ${m['obtainedMarks'] ?? ''}/${m['exam']?['totalMarks'] ?? ''}', subtitle: (m) { final total = double.tryParse(m['exam']?['totalMarks']?.toString() ?? ''); final obtained = double.tryParse(m['obtainedMarks']?.toString() ?? ''); final percent = total != null && total > 0 && obtained != null ? ' · ${(obtained / total * 100).toStringAsFixed(1)}%' : ''; return '${m['exam']?['examDate'] ?? ''}${percent} · ${m['remarks'] ?? ''}'; }),
      _SectionTitle(tr('Recent attendance', 'حالیہ حاضری')), _JsonList(items: _data['attendance'], empty: tr('No attendance records.', 'حاضری کا ریکارڈ موجود نہیں۔'), title: (m) => '${m['status'] ?? ''}', subtitle: (m) => '${m['attendanceDate'] ?? ''}'),
      _SectionTitle(tr('Fee invoices', 'فیس بل')), _JsonList(items: _data['invoices'], empty: tr('No fee invoices.', 'فیس بل موجود نہیں۔'), title: (m) => '${m['invoiceNo'] ?? ''} · PKR ${m['amount'] ?? ''}', subtitle: (m) { final payments = m['payments'] as List? ?? []; final paid = payments.fold<double>(0, (sum, item) => sum + (double.tryParse((item as Map)['amount']?.toString() ?? '0') ?? 0)); final amount = double.tryParse(m['amount']?.toString() ?? '0') ?? 0; return '${m['status'] ?? ''} · ${m['dueDate'] ?? ''} · ${tr('Paid', 'ادا شدہ')}: PKR ${paid.toStringAsFixed(2)} · ${tr('Balance', 'بقایا')}: PKR ${(amount - paid).clamp(0, double.infinity).toStringAsFixed(2)}'; }),
    ]);
  }
  Widget _homeworkCard(Map<String, dynamic> homework) {
    final submissions = homework['submissions'] as List? ?? [];
    final submitted = submissions.isNotEmpty ? Map<String, dynamic>.from(submissions.first as Map) : null;
    final feedback = submitted?['teacherFeedback'];
    final obtained = submitted?['obtainedMarks'];
    final totalMarks = homework['totalMarks']?.toString() ?? '100';
    final score = obtained == null ? tr('Not graded yet', 'ابھی نمبر نہیں ملے') : '${tr('Score', 'نمبر')}: $obtained / $totalMarks';
    final due = homework['dueDate'] == null ? tr('No deadline', 'آخری تاریخ مقرر نہیں') : '${tr('Due', 'آخری تاریخ')}: ${homework['dueDate']}';
    return Card(child: ListTile(
      title: Text(homework['title']?.toString() ?? tr('Homework', 'ہوم ورک')),
      subtitle: Text('${homework['instructions'] ?? ''}\n$due · $totalMarks ${tr('marks', 'نمبر')}\n${submitted == null ? tr('Not submitted yet', 'ابھی جمع نہیں کرایا') : tr('Submitted', 'جمع ہو چکا')} · $score${feedback == null ? '' : '\n${tr('Teacher feedback', 'استاد کا تبصرہ')}: $feedback'}'),
      isThreeLine: true,
      trailing: IconButton(tooltip: tr('Submit or update answer', 'جواب جمع یا تبدیل کریں'), icon: const Icon(Icons.upload_file), onPressed: () => _submitHomework(homework)),
    ));
  }

  Future<void> _submitHomework(Map<String, dynamic> homework) async {
    final response = TextEditingController(text: ((homework['submissions'] as List? ?? []).isNotEmpty) ? ((homework['submissions'] as List).first as Map)['responseText']?.toString() ?? '' : '');
    final saved = await showDialog<bool>(context: context, builder: (ctx) => AlertDialog(
      title: Text(tr('Submit homework', 'ہوم ورک جمع کریں')),
      content: TextField(controller: response, autofocus: true, maxLines: 7, maxLength: 12000, decoration: InputDecoration(hintText: tr('Write your answer here', 'اپنا جواب یہاں لکھیں'))),
      actions: [TextButton(onPressed: () => Navigator.pop(ctx, false), child: Text(tr('Cancel', 'منسوخ'))), FilledButton(onPressed: () => Navigator.pop(ctx, true), child: Text(tr('Submit', 'جمع کریں')))],
    ));
    if (!mounted) { response.dispose(); return; }
    if (saved != true || response.text.trim().isEmpty) { response.dispose(); return; }
    try {
      await PortalApi().post('/portal/student/homework/${homework['id']}/submit', {'responseText': response.text.trim()});
      await _load();
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(tr('Homework submitted.', 'ہوم ورک جمع ہو گیا۔'))));
    } catch (e) {
      if (PortalApi.isNetworkError(e)) {
        await PortalApi().queuePendingHomework(homework['id'].toString(), response.text.trim());
        final count = await PortalApi().pendingHomeworkCount();
        if (mounted) {
          setState(() => _pendingHomeworkCount = count);
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(tr('Saved offline. It will submit automatically when internet returns.', 'آف لائن محفوظ ہو گیا۔ انٹرنیٹ بحال ہونے پر خود جمع ہو جائے گا۔'))));
        }
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))));
      }
    } finally { response.dispose(); }
  }

  Widget _teacherContent() {
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      _SectionTitle(tr('My profile', 'میرا پروفائل')), _InfoCard(items: {'Employee number': _data['teacherProfile']?['employeeNo'], 'Name': '${_data['teacherProfile']?['firstName'] ?? ''} ${_data['teacherProfile']?['lastName'] ?? ''}', 'Email': _data['teacherProfile']?['email'], 'Phone': _data['teacherProfile']?['phone']}),
      _SectionTitle(tr('Assigned classes', 'مقررہ کلاسز')), _JsonList(items: _data['classes'], empty: tr('No classes assigned.', 'ابھی کوئی کلاس مقرر نہیں۔'), title: (m) => '${m['schoolClass']?['name'] ?? ''}', subtitle: (m) => '${m['schoolClass']?['_count']?['students'] ?? 0} students · ${m['isClassLead'] == true ? 'Class lead' : 'Teacher'}'),
      _SectionTitle(tr('Parent messages', 'والدین کے پیغامات')),
      _Notice(text: tr('Open an assigned class to contact a linked parent. Only guardians linked to that student are listed.', 'مقررہ کلاس کھول کر متعلقہ طالب علم کے والدین سے رابطہ کریں۔ صرف منسلک سرپرست دکھائے جاتے ہیں۔')),
      for (final assignment in (_data['classes'] as List? ?? [])) _teacherMessageClass(Map<String, dynamic>.from(assignment as Map)),
      _SectionTitle(tr('My timetable', 'میرا ٹائم ٹیبل')), _JsonList(items: _data['timetable'], empty: tr('No timetable published.', 'ٹائم ٹیبل موجود نہیں۔'), title: (m) => '${m['subject']?['name'] ?? ''} · ${m['schoolClass']?['name'] ?? ''}', subtitle: (m) => '${m['startsAt'] ?? ''} – ${m['endsAt'] ?? ''} · ${m['room'] ?? ''}'),
      _SectionTitle(tr('Recent homework & submissions', 'حالیہ ہوم ورک اور جوابات')),
      if ((_data['homework'] as List? ?? []).isEmpty) Text(tr('No homework published.', 'ہوم ورک موجود نہیں۔')),
      for (final item in (_data['homework'] as List? ?? [])) _teacherHomeworkCard(Map<String, dynamic>.from(item as Map)),
      Wrap(spacing: 8, runSpacing: 8, children: [FilledButton.icon(onPressed: _createHomework, icon: const Icon(Icons.add), label: Text(tr('Publish homework', 'ہوم ورک جاری کریں'))), OutlinedButton.icon(onPressed: _markAttendance, icon: const Icon(Icons.fact_check_outlined), label: Text(tr('Mark attendance', 'حاضری لگائیں'))), OutlinedButton.icon(onPressed: _enterResults, icon: const Icon(Icons.grade_outlined), label: Text(tr('Enter marks', 'نمبر درج کریں')))]),
    ]);
  }
  Widget _teacherHomeworkCard(Map<String, dynamic> homework) => Card(
    child: ListTile(
      title: Text(homework['title']?.toString() ?? tr('Homework', 'ہوم ورک')),
      subtitle: Text('${homework['schoolClass']?['name'] ?? ''} · ${homework['dueDate'] ?? tr('No deadline', 'آخری تاریخ مقرر نہیں')}'),
      trailing: IconButton(
        tooltip: tr('Review submissions', 'طلبہ کے جوابات دیکھیں'),
        icon: const Icon(Icons.rate_review_outlined),
        onPressed: () => _reviewHomework(homework),
      ),
      onTap: () => _reviewHomework(homework),
    ),
  );

  Future<void> _reviewHomework(Map<String, dynamic> homework) async {
    try {
      final submissions = await PortalApi().getList('/portal/teacher/homework/${homework['id']}/submissions');
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          title: Text(tr('Submissions · ${homework['title']}', 'جوابات · ${homework['title']}')),
          content: SizedBox(
            width: 520,
            child: submissions.isEmpty
                ? Text(tr('No student submissions yet.', 'ابھی کسی طالب علم نے جواب جمع نہیں کرایا۔'))
                : ListView.builder(
                    shrinkWrap: true,
                    itemCount: submissions.length,
                    itemBuilder: (context, index) {
                      final item = Map<String, dynamic>.from(submissions[index] as Map);
                      final student = Map<String, dynamic>.from(item['student'] as Map? ?? {});
                      return Card(
                        child: ListTile(
                          title: Text('${student['firstName'] ?? ''} ${student['lastName'] ?? ''} · ${student['admissionNo'] ?? ''}'),
                          subtitle: Text('${item['responseText'] ?? ''}${item['obtainedMarks'] == null ? '' : '\n${tr('Marks', 'نمبر')}: ${item['obtainedMarks']} / ${homework['totalMarks'] ?? 100}'}${item['teacherFeedback'] == null ? '' : '\n${tr('Feedback', 'تبصرہ')}: ${item['teacherFeedback']}'}'),
                          isThreeLine: true,
                          trailing: IconButton(
                            icon: const Icon(Icons.feedback_outlined),
                            tooltip: tr('Grade submission', 'جواب کو نمبر دیں'),
                            onPressed: () async {
                              final feedback = TextEditingController(text: item['teacherFeedback']?.toString() ?? '');
                              final marks = TextEditingController(text: item['obtainedMarks']?.toString() ?? '');
                              try {
                                final save = await showDialog<bool>(
                                  context: dialogContext,
                                  builder: (ctx) => AlertDialog(
                                    title: Text(tr('Grade & feedback', 'نمبر اور تبصرہ')),
                                    content: Column(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        TextField(controller: marks, keyboardType: const TextInputType.numberWithOptions(decimal: true), decoration: InputDecoration(labelText: '${tr('Obtained marks', 'حاصل کردہ نمبر')} / ${homework['totalMarks'] ?? 100}')),
                                        TextField(controller: feedback, maxLines: 4, maxLength: 4000, decoration: InputDecoration(hintText: tr('Write feedback for this student', 'طالب علم کے لیے تبصرہ لکھیں'))),
                                      ],
                                    ),
                                    actions: [
                                      TextButton(onPressed: () => Navigator.pop(ctx, false), child: Text(tr('Cancel', 'منسوخ'))),
                                      FilledButton(onPressed: () => Navigator.pop(ctx, true), child: Text(tr('Save', 'محفوظ کریں'))),
                                    ],
                                  ),
                                );
                                if (save == true && feedback.text.trim().isNotEmpty) {
                                  final score = marks.text.trim().isEmpty ? null : double.tryParse(marks.text.trim());
                                  if (marks.text.trim().isNotEmpty && (score == null || score < 0 || score > (double.tryParse(homework['totalMarks']?.toString() ?? '100') ?? 100))) {
                                    if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(tr('Enter a valid score within the total marks.', 'کل نمبروں کے اندر درست نمبر درج کریں۔'))));
                                  } else {
                                    await PortalApi().post('/portal/teacher/homework/feedback', {
                                      'submissionId': item['id'],
                                      'feedback': feedback.text.trim(),
                                      if (score != null) 'obtainedMarks': score,
                                    });
                                    if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(tr('Grade saved.', 'نمبر محفوظ ہو گئے۔'))));
                                    if (dialogContext.mounted) Navigator.pop(dialogContext);
                                    if (mounted) await _reviewHomework(homework);
                                  }
                                } else if (save == true && mounted) {
                                  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(tr('Enter feedback before saving.', 'محفوظ کرنے سے پہلے تبصرہ درج کریں۔'))));
                                }
                              } catch (e) {
                                if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))));
                              } finally {
                                feedback.dispose();
                                marks.dispose();
                              }
                            },
                          ),
                        ),
                      );
                    },
                  ),
          ),
          actions: [TextButton(onPressed: () => Navigator.pop(dialogContext), child: Text(tr('Close', 'بند کریں')))],
        ),
      );
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))));
    }
  }

  Widget _teacherMessageClass(Map<String, dynamic> assignment) {
    final cls = Map<String, dynamic>.from(assignment['schoolClass'] as Map? ?? {});
    return Card(child: ListTile(leading: const Icon(Icons.forum_outlined), title: Text(cls['name']?.toString() ?? tr('Class', 'کلاس')), subtitle: Text(tr('View students and message their guardians', 'طلبہ اور ان کے سرپرستوں کو پیغام دیں')), trailing: const Icon(Icons.chevron_right), onTap: () async {
      try {
        final result = await PortalApi().get('/portal/teacher/classes/${cls['id']}/students');
        final students = result['students'] as List? ?? [];
        if (!mounted) return;
        await showModalBottomSheet<void>(context: context, isScrollControlled: true, builder: (sheetContext) => SafeArea(child: SizedBox(height: MediaQuery.of(sheetContext).size.height * .72, child: ListView(padding: const EdgeInsets.all(16), children: [Text(tr('Students & guardians', 'طلبہ اور سرپرست'), style: Theme.of(sheetContext).textTheme.titleLarge), const SizedBox(height: 12), if (students.isEmpty) _Empty(text: tr('No students in this class.', 'اس کلاس میں طلبہ موجود نہیں۔')), ...students.map((entry) { final student = Map<String, dynamic>.from(entry as Map); final guardians = student['guardianLinks'] as List? ?? []; return Card(child: ExpansionTile(title: Text('${student['firstName'] ?? ''} ${student['lastName'] ?? ''}'), subtitle: Text(student['admissionNo']?.toString() ?? ''), children: guardians.map((g) { final guardian = Map<String, dynamic>.from((g as Map)['guardian'] as Map); return ListTile(title: Text(guardian['fullName']?.toString() ?? tr('Parent', 'والدین')), trailing: const Icon(Icons.chat_outlined), onTap: () { Navigator.pop(sheetContext); _openMessageThread(studentId: student['id'].toString(), counterpartId: guardian['id'].toString(), title: '${student['firstName'] ?? ''} · ${guardian['fullName'] ?? ''}'); }); }).toList())); })]))));
      } catch (e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString().replaceFirst('Exception: ', '')))); }
    }));
  }

  Future<void> _openMessageThread({required String studentId, required String counterpartId, required String title}) async {
    await Navigator.of(context).push(MaterialPageRoute(builder: (_) => MessageThreadScreen(studentId: studentId, counterpartId: counterpartId, title: title, urdu: ur)));
  }

  Future<void> _createHomework() async {
    final classes = (_data['classes'] as List?) ?? [];
    if (classes.isEmpty) { ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(tr('No assigned class is available.', 'کوئی مقررہ کلاس دستیاب نہیں۔')))); return; }
    final title = TextEditingController(); final instructions = TextEditingController(); String classId = (classes.first as Map)['schoolClass']['id'].toString();
    final saved = await showDialog<bool>(context: context, builder: (dialogContext) => StatefulBuilder(builder: (context, setDialog) => AlertDialog(
      title: Text(tr('Publish homework', 'ہوم ورک جاری کریں')),
      content: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, children: [
        DropdownButtonFormField<String>(value: classId, decoration: InputDecoration(labelText: tr('Class', 'کلاس')), items: classes.map((entry) { final item = Map<String, dynamic>.from(entry as Map); final cls = Map<String, dynamic>.from(item['schoolClass'] as Map); return DropdownMenuItem(value: cls['id'].toString(), child: Text(cls['name'].toString())); }).toList(), onChanged: (v) => setDialog(() => classId = v ?? classId)),
        const SizedBox(height: 12), TextField(controller: title, maxLength: 160, decoration: InputDecoration(labelText: tr('Homework title', 'ہوم ورک کا عنوان'))),
        TextField(controller: instructions, maxLines: 4, maxLength: 10000, decoration: InputDecoration(labelText: tr('Instructions', 'ہدایات'))),
      ])),
      actions: [TextButton(onPressed: () => Navigator.pop(dialogContext, false), child: Text(tr('Cancel', 'منسوخ'))), FilledButton(onPressed: () => Navigator.pop(dialogContext, true), child: Text(tr('Publish', 'جاری کریں')))],
    )));
    if (!mounted) { title.dispose(); instructions.dispose(); return; }
    if (saved != true || title.text.trim().isEmpty || instructions.text.trim().isEmpty) { title.dispose(); instructions.dispose(); return; }
    try { await PortalApi().post('/portal/teacher/homework', {'classId': classId, 'title': title.text.trim(), 'instructions': instructions.text.trim()}); await _load(); if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(tr('Homework published.', 'ہوم ورک جاری ہو گیا۔')))); }
    catch (e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString().replaceFirst('Exception: ', '')))); }
    finally { title.dispose(); instructions.dispose(); }
  }
  Future<void> _markAttendance() async {
    final classes = (_data['classes'] as List?) ?? [];
    if (classes.isEmpty) return;
    final cls = Map<String, dynamic>.from((classes.first as Map)['schoolClass'] as Map);
    try {
      final roster = await PortalApi().getCached('/portal/teacher/classes/${cls['id']}/students');
      final students = (roster['students'] as List?) ?? [];
      if (students.isEmpty || !mounted) return;
      String studentId = (students.first as Map)['id'].toString();
      String status = 'PRESENT';
      final payload = await showDialog<Map<String, String>>(
        context: context,
        builder: (ctx) => StatefulBuilder(builder: (ctx, setDialog) => AlertDialog(
          title: Text(tr('Mark attendance · ${cls['name']}', 'حاضری · ${cls['name']}')),
          content: Column(mainAxisSize: MainAxisSize.min, children: [
            DropdownButtonFormField<String>(value: studentId, decoration: InputDecoration(labelText: tr('Student', 'طالب علم')), items: students.map((e) { final m = Map<String, dynamic>.from(e as Map); return DropdownMenuItem(value: m['id'].toString(), child: Text('${m['admissionNo']} · ${m['firstName']} ${m['lastName']}')); }).toList(), onChanged: (v) => setDialog(() => studentId = v ?? studentId)),
            DropdownButtonFormField<String>(value: status, decoration: InputDecoration(labelText: tr('Status', 'حاضری')), items: ['PRESENT','ABSENT','LATE','LEAVE'].map((v) => DropdownMenuItem(value: v, child: Text(v))).toList(), onChanged: (v) => setDialog(() => status = v ?? status)),
          ]),
          actions: [TextButton(onPressed: () => Navigator.pop(ctx), child: Text(tr('Cancel','منسوخ'))), FilledButton(onPressed: () => Navigator.pop(ctx, {'studentId': studentId, 'status': status}), child: Text(tr('Save','محفوظ کریں')))],
        )),
      );
      if (payload == null) return;
      final attendance = {...payload, 'attendanceDate': DateTime.now().toIso8601String().substring(0,10)};
      try {
        await PortalApi().post('/portal/teacher/attendance', attendance);
        if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(tr('Attendance saved.', 'حاضری محفوظ ہو گئی۔'))));
      } catch (error) {
        if (!PortalApi.isNetworkError(error)) rethrow;
        await PortalApi().queuePendingAttendance(attendance);
        final count = await PortalApi().pendingAttendanceCount();
        if (mounted) {
          setState(() => _pendingAttendanceCount = count);
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(tr('Attendance saved offline. It will sync on refresh after internet returns.', 'حاضری آف لائن محفوظ ہو گئی۔ انٹرنیٹ بحال ہونے پر ریفریش سے سنک ہو جائے گی۔'))));
        }
      }
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString().replaceFirst('Exception: ',''))));
    }
  }

  Future<void> _enterResults() async {
    final classes = (_data['classes'] as List?) ?? [];
    if (classes.isEmpty) return;
    final cls = Map<String, dynamic>.from((classes.first as Map)['schoolClass'] as Map);
    try {
      final values = await Future.wait([PortalApi().get('/portal/teacher/classes/${cls['id']}/students'), PortalApi().get('/portal/teacher/classes/${cls['id']}/exams')]);
      final students = (values[0]['students'] as List?) ?? []; final exams = values[1] as List? ?? [];
      if (students.isEmpty || exams.isEmpty || !mounted) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(tr('This class needs students and published exams first.','اس کلاس میں پہلے طلبہ اور امتحانات شامل کریں۔')))); return; }
      String studentId = (students.first as Map)['id'].toString(); String examId = (exams.first as Map)['id'].toString();
      final marks = TextEditingController(); final remarks = TextEditingController();
      final payload = await showDialog<Map<String, dynamic>>(context: context, builder: (ctx) => StatefulBuilder(builder: (ctx, setDialog) => AlertDialog(
        title: Text(tr('Enter exam marks','امتحانی نمبر درج کریں')),
        content: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, children: [
          DropdownButtonFormField<String>(value: examId, decoration: InputDecoration(labelText: tr('Exam','امتحان')), items: exams.map((e) { final m = Map<String,dynamic>.from(e as Map); return DropdownMenuItem(value: m['id'].toString(), child: Text('${m['title']} / ${m['totalMarks']}')); }).toList(), onChanged: (v) => setDialog(() => examId = v ?? examId)),
          DropdownButtonFormField<String>(value: studentId, decoration: InputDecoration(labelText: tr('Student','طالب علم')), items: students.map((e) { final m = Map<String,dynamic>.from(e as Map); return DropdownMenuItem(value: m['id'].toString(), child: Text('${m['admissionNo']} · ${m['firstName']} ${m['lastName']}')); }).toList(), onChanged: (v) => setDialog(() => studentId = v ?? studentId)),
          TextField(controller: marks, keyboardType: const TextInputType.numberWithOptions(decimal: true), decoration: InputDecoration(labelText: tr('Obtained marks','حاصل کردہ نمبر'))),
          TextField(controller: remarks, maxLength: 1000, decoration: InputDecoration(labelText: tr('Remarks (optional)','تبصرہ (اختیاری)'))),
        ])), actions: [TextButton(onPressed: () => Navigator.pop(ctx), child: Text(tr('Cancel','منسوخ'))), FilledButton(onPressed: double.tryParse(marks.text) == null ? null : () => Navigator.pop(ctx, {'examId': examId, 'studentId': studentId, 'obtainedMarks': double.parse(marks.text.trim()), 'remarks': remarks.text.trim()}), child: Text(tr('Save marks','نمبر محفوظ کریں')))])));
      if (payload != null) { await PortalApi().post('/portal/teacher/results', payload); if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(tr('Result saved.','نتیجہ محفوظ ہو گیا۔')))); }
      marks.dispose(); remarks.dispose();
    } catch (e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString().replaceFirst('Exception: ','')))); }
  }

  Widget _parentContent() {
    final students = (_data['students'] as List?) ?? [];
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      _SectionTitle(tr('My children', 'میرے بچے')),
      _Notice(text: tr('Contact your child’s assigned teacher securely from the messaging option below.', 'نیچے پیغام رسانی کے ذریعے اپنے بچے کے مقررہ استاد سے محفوظ رابطہ کریں۔')),
      if (students.isEmpty) _Empty(text: tr('No children are linked to this parent account yet.', 'اس اکاؤنٹ کے ساتھ ابھی کوئی بچہ منسلک نہیں۔')),
      ...students.map((link) { final student = (link['student'] as Map<String, dynamic>?) ?? {}; return Card(child: Padding(padding: const EdgeInsets.all(14), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text('${student['firstName'] ?? ''} ${student['lastName'] ?? ''}', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.bold)), Text('${student['admissionNo'] ?? ''} · ${(student['schoolClass'] as Map?)?['name'] ?? 'Class not assigned'}'), Text('${link['relationship'] ?? ''} ${link['isPrimary'] == true ? '· Primary guardian' : ''}', style: const TextStyle(color: Colors.black54)),
        const Divider(),
        if (student['transportAssignment'] is Map && (student['transportAssignment'] as Map)['isActive'] == true) _transportCard(Map<String, dynamic>.from(student['transportAssignment'] as Map)),
        if (student['id'] != null && ((student['schoolClass'] as Map?)?['teacherAssignments'] as List? ?? []).isNotEmpty)
          ...(((student['schoolClass'] as Map)['teacherAssignments'] as List).map((assignment) { final teacher = Map<String, dynamic>.from((assignment as Map)['teacher'] as Map); return Padding(padding: const EdgeInsets.only(bottom: 6), child: OutlinedButton.icon(onPressed: () => _openMessageThread(studentId: student['id'].toString(), counterpartId: teacher['id'].toString(), title: '${teacher['firstName'] ?? ''} ${teacher['lastName'] ?? ''}'), icon: const Icon(Icons.chat_bubble_outline), label: Text('${tr('Message teacher', 'استاد کو پیغام')}: ${teacher['firstName'] ?? ''} ${teacher['lastName'] ?? ''}'))); })),
        ..._parentTimetable(student),
        ..._parentHomework(student),
        ..._parentResults(student),
        Text(tr('Attendance', 'حاضری'), style: const TextStyle(fontWeight: FontWeight.w600)), ..._simpleItems(student['attendance'], (m) => '${m['attendanceDate'] ?? ''} · ${m['status'] ?? ''}'),
        const SizedBox(height: 8), Text(tr('Fee invoices', 'فیس بل'), style: const TextStyle(fontWeight: FontWeight.w600)), ..._simpleItems(student['invoices'], (m) {
          final payments = m['payments'] as List? ?? [];
          final paid = payments.fold<double>(0, (sum, item) => sum + (double.tryParse((item as Map)['amount']?.toString() ?? '0') ?? 0));
          final amount = double.tryParse(m['amount']?.toString() ?? '0') ?? 0;
          final balance = (amount - paid).clamp(0, double.infinity).toStringAsFixed(2);
          return '${m['invoiceNo'] ?? ''} · PKR ${m['amount'] ?? ''} · ${m['status'] ?? ''} · ${tr('Paid', 'ادا شدہ')}: ${paid.toStringAsFixed(2)} · ${tr('Balance', 'بقایا')}: $balance';
        }),
      ]))); }),
    ]);
  }
  List<Widget> _parentTimetable(Map<String, dynamic> student) {
    final schoolClass = student['schoolClass'] as Map?;
    final entries = schoolClass?['timetableEntries'] as List? ?? [];
    return [
      const SizedBox(height: 8),
      Text(tr('Timetable', 'ٹائم ٹیبل'), style: const TextStyle(fontWeight: FontWeight.w600)),
      ..._simpleItems(entries, (m) => '${m['dayOfWeek'] ?? ''} · ${m['subject']?['name'] ?? ''} · ${m['startsAt'] ?? ''}-${m['endsAt'] ?? ''} · ${m['teacher']?['firstName'] ?? ''} ${m['teacher']?['lastName'] ?? ''}'),
    ];
  }

  List<Widget> _parentHomework(Map<String, dynamic> student) {
    final schoolClass = student['schoolClass'] as Map?;
    final assignments = schoolClass?['homeworks'] as List? ?? [];
    final submissions = student['homeworkSubmissions'] as List? ?? [];
    final byHomework = <String, Map<String, dynamic>>{};
    for (final raw in submissions) {
      final item = Map<String, dynamic>.from(raw as Map);
      final homework = Map<String, dynamic>.from(item['homework'] as Map? ?? {});
      if (homework['id'] != null) byHomework[homework['id'].toString()] = item;
    }
    return [
      const SizedBox(height: 8),
      Text(tr('Homework', 'ہوم ورک'), style: const TextStyle(fontWeight: FontWeight.w600)),
      if (assignments.isEmpty) Text(tr('No homework assigned.', 'کوئی ہوم ورک نہیں دیا گیا۔')),
      ...assignments.map((raw) {
        final homework = Map<String, dynamic>.from(raw as Map);
        final submission = byHomework[homework['id']?.toString()];
        final marks = submission?['obtainedMarks'] == null ? tr('Not graded', 'نمبر نہیں ملے') : '${submission?['obtainedMarks']} / ${homework['totalMarks']}';
        final status = submission == null ? tr('Not submitted', 'جمع نہیں ہوا') : tr('Submitted', 'جمع ہو گیا');
        final title = homework['title']?.toString() ?? '';
        final dueDate = homework['dueDate']?.toString() ?? '';
        final feedback = submission?['teacherFeedback']?.toString() ?? '';
        final feedbackPart = feedback.isEmpty ? '' : ' · $feedback';
        final detail = '• $title · $status · $marks · $dueDate$feedbackPart';
        return Padding(padding: const EdgeInsets.symmetric(vertical: 3), child: Text(detail, style: const TextStyle(fontSize: 13)));
      }),
    ];
  }

  List<Widget> _parentResults(Map<String, dynamic> student) {
    final results = student['examResults'] as List? ?? [];
    return [
      const SizedBox(height: 8),
      Text(tr('Exam results', 'امتحانی نتائج'), style: const TextStyle(fontWeight: FontWeight.w600)),
      ..._simpleItems(results, (m) {
        final exam = m['exam'] as Map? ?? {};
        return '${exam['title'] ?? ''} · ${exam['subject']?['name'] ?? ''} · ${m['obtainedMarks'] ?? ''}/${exam['totalMarks'] ?? ''} · ${exam['examDate'] ?? ''}';
      }),
    ];
  }

  List<Widget> _simpleItems(dynamic items, String Function(Map<String, dynamic>) text) { if (items is! List || items.isEmpty) return [const Text('—', style: TextStyle(color: Colors.black45))]; return items.take(5).map((e) => Padding(padding: const EdgeInsets.symmetric(vertical: 3), child: Text(text(Map<String, dynamic>.from(e as Map)), style: const TextStyle(fontSize: 13)))).toList(); }
}

class MessageThreadScreen extends StatefulWidget {
  const MessageThreadScreen({super.key, required this.studentId, required this.counterpartId, required this.title, required this.urdu});
  final String studentId, counterpartId, title; final bool urdu;
  @override State<MessageThreadScreen> createState() => _MessageThreadScreenState();
}
class _MessageThreadScreenState extends State<MessageThreadScreen> {
  final _composer = TextEditingController(); final _scroll = ScrollController(); List<dynamic> _messages = []; bool _loading = true, _sending = false; String? _error; String _role = 'PARENT';
  String tr(String en, String ur) => widget.urdu ? ur : en;
  @override void initState() { super.initState(); _loadRole(); _load(); }
  Future<void> _loadRole() async { final role = await _storage.read(key: 'portalRole'); if (mounted && role != null) setState(() => _role = role); }
  @override void dispose() { _composer.dispose(); _scroll.dispose(); super.dispose(); }
  Future<void> _load() async { try { final data = await PortalApi().getList('/portal/messages/${widget.studentId}/${widget.counterpartId}'); if (!mounted) return; setState(() { _messages = data; _loading = false; _error = null; }); WidgetsBinding.instance.addPostFrameCallback((_) { if (_scroll.hasClients) _scroll.jumpTo(_scroll.position.maxScrollExtent); }); } catch (e) { if (mounted) setState(() { _error = e.toString().replaceFirst('Exception: ', ''); _loading = false; }); } }
  Future<void> _send() async { final content = _composer.text.trim(); if (content.isEmpty || _sending) return; setState(() => _sending = true); try { await PortalApi().post('/portal/messages', {'studentId': widget.studentId, 'counterpartId': widget.counterpartId, 'content': content}); _composer.clear(); await _load(); } catch (e) { if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString().replaceFirst('Exception: ', '')))); } finally { if (mounted) setState(() => _sending = false); } }
  @override Widget build(BuildContext context) => Directionality(textDirection: widget.urdu ? TextDirection.rtl : TextDirection.ltr, child: Scaffold(appBar: AppBar(title: Text(widget.title), actions: [IconButton(onPressed: _load, icon: const Icon(Icons.refresh))]), body: Column(children: [Expanded(child: _loading ? const Center(child: CircularProgressIndicator()) : _error != null ? Center(child: Text(_error!)) : _messages.isEmpty ? Center(child: Text(tr('No messages yet. Start the conversation.', 'ابھی کوئی پیغام نہیں۔ گفتگو شروع کریں۔'))) : ListView.builder(controller: _scroll, padding: const EdgeInsets.all(12), itemCount: _messages.length, itemBuilder: (context, index) { final message = Map<String, dynamic>.from(_messages[index] as Map); final mine = message['senderRole']?.toString().toUpperCase() == _role.toUpperCase(); return Align(alignment: mine ? Alignment.centerRight : Alignment.centerLeft, child: Card(color: mine ? const Color(0xFFEAF1FB) : Colors.white, child: Padding(padding: const EdgeInsets.all(12), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(message['content']?.toString() ?? ''), const SizedBox(height: 4), Text(message['createdAt']?.toString() ?? '', style: const TextStyle(fontSize: 10, color: Colors.black54))])))); })), SafeArea(child: Padding(padding: const EdgeInsets.all(10), child: Row(children: [Expanded(child: TextField(controller: _composer, minLines: 1, maxLines: 4, maxLength: 5000, decoration: InputDecoration(hintText: tr('Write a message…', 'پیغام لکھیں…'), border: const OutlineInputBorder(), counterText: ''))), const SizedBox(width: 8), IconButton.filled(onPressed: _sending ? null : _send, icon: _sending ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.send))])))])));
}

class _WelcomeCard extends StatelessWidget { const _WelcomeCard({required this.name, required this.role}); final String name, role; @override Widget build(BuildContext context) => Container(padding: const EdgeInsets.all(18), decoration: BoxDecoration(gradient: const LinearGradient(colors: [_blue, Color(0xFF315D98)]), borderRadius: BorderRadius.circular(18)), child: Row(children: [CircleAvatar(backgroundColor: Colors.white24, child: Icon(_roleIcon(role), color: Colors.white)), const SizedBox(width: 12), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [const Text('WELCOME BACK', style: TextStyle(color: Colors.white70, fontSize: 11, letterSpacing: 1)), Text(name, style: const TextStyle(color: Colors.white, fontSize: 19, fontWeight: FontWeight.bold)), Text(role, style: const TextStyle(color: Colors.white70))]))])); }
class _SectionTitle extends StatelessWidget { const _SectionTitle(this.title); final String title; @override Widget build(BuildContext context) => Padding(padding: const EdgeInsets.only(top: 18, bottom: 8), child: Text(title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.bold, color: _blue))); }
class _InfoCard extends StatelessWidget { const _InfoCard({required this.items}); final Map<String, dynamic> items; @override Widget build(BuildContext context) => Card(child: Padding(padding: const EdgeInsets.all(14), child: Column(children: items.entries.where((e) => e.value != null && e.value.toString().isNotEmpty).map((e) => Padding(padding: const EdgeInsets.symmetric(vertical: 5), child: Row(children: [Expanded(child: Text(e.key, style: const TextStyle(color: Colors.black54))), Expanded(child: Text(e.value.toString(), textAlign: TextAlign.end, style: const TextStyle(fontWeight: FontWeight.w600)))]))).toList()))); }
class _JsonList extends StatelessWidget { const _JsonList({required this.items, required this.empty, required this.title, required this.subtitle}); final dynamic items; final String empty; final String Function(Map<String, dynamic>) title, subtitle; @override Widget build(BuildContext context) { if (items is! List || items.isEmpty) return _Empty(text: empty); return Card(child: Column(children: items.take(12).map<Widget>((e) { final m = Map<String, dynamic>.from(e as Map); return ListTile(dense: true, title: Text(title(m)), subtitle: Text(subtitle(m)), leading: const Icon(Icons.circle, size: 9, color: _blue)); }).toList())); } }
class _Empty extends StatelessWidget { const _Empty({required this.text}); final String text; @override Widget build(BuildContext context) => Card(child: Padding(padding: const EdgeInsets.all(16), child: Text(text, style: const TextStyle(color: Colors.black54)))); }
class _Notice extends StatelessWidget { const _Notice({required this.text}); final String text; @override Widget build(BuildContext context) => Card(color: const Color(0xFFEAF1FB), child: Padding(padding: const EdgeInsets.all(14), child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [const Icon(Icons.info_outline, color: _blue), const SizedBox(width: 10), Expanded(child: Text(text, style: const TextStyle(color: _blue)))]))); }
class _ErrorView extends StatelessWidget { const _ErrorView({required this.message, required this.retry}); final String message; final VoidCallback retry; @override Widget build(BuildContext context) => Center(child: Padding(padding: const EdgeInsets.all(24), child: Column(mainAxisSize: MainAxisSize.min, children: [const Icon(Icons.cloud_off, size: 46, color: Colors.black45), const SizedBox(height: 12), Text(message, textAlign: TextAlign.center), const SizedBox(height: 16), FilledButton.icon(onPressed: retry, icon: const Icon(Icons.refresh), label: const Text('Try again'))]))); }
