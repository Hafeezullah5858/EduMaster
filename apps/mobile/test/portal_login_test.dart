import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:edumaster_mobile/src/edumaster_app.dart';

void main() {
  testWidgets('student application shows secure school login', (tester) async {
    await tester.pumpWidget(const EduMasterApp(forcedRole: 'STUDENT'));
    expect(find.text('EduMaster'), findsOneWidget);
    expect(find.text('Student Portal'), findsOneWidget);
    expect(find.text('School code / URL name'), findsOneWidget);
    expect(find.text('Student ID / Roll number'), findsOneWidget);
    expect(find.text('Access code from school admin'), findsOneWidget);
  });

  testWidgets('teacher application identifies teacher portal', (tester) async {
    await tester.pumpWidget(const EduMasterApp(forcedRole: 'TEACHER'));
    expect(find.text('Teacher Portal'), findsOneWidget);
    expect(find.text('Teacher ID'), findsOneWidget);
  });

  testWidgets('parent application identifies parent portal', (tester) async {
    await tester.pumpWidget(const EduMasterApp(forcedRole: 'PARENT'));
    expect(find.text('Parent Portal'), findsOneWidget);
    expect(find.text('Parent ID / registered mobile'), findsOneWidget);
  });

  test('offline detection only treats network failures as offline', () {
    expect(PortalApi.isNetworkError(SocketException('offline')), isTrue);
    expect(PortalApi.isNetworkError(const PortalApiException(403, 'Module disabled')), isFalse);
    expect(PortalApi.isNetworkError(const PortalApiException(503, 'Service unavailable')), isTrue);
  });
}
