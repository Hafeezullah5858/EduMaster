import 'package:flutter/material.dart';
import 'src/edumaster_app.dart';

void main() => runEduMaster();

void runEduMaster({String? forcedRole}) {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(EduMasterApp(forcedRole: forcedRole));
}
