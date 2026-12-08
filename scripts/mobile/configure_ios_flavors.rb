require 'fileutils'
require 'xcodeproj'

root = File.expand_path('../..', __dir__)
project_path = File.join(root, 'apps/mobile/ios/Runner.xcodeproj')
project = Xcodeproj::Project.open(project_path)
flavors = {
  'teacher' => ['EduMaster Teacher', 'com.edumaster.edumaster.teacher'],
  'student' => ['EduMaster Student', 'com.edumaster.edumaster.student'],
  'parent' => ['EduMaster Parent', 'com.edumaster.edumaster.parent']
}

def add_flavor_configs(project, configuration_list, flavors, target_kind)
  base_configs = configuration_list.build_configurations.dup
  base_configs.each do |base|
    next unless %w[Debug Release Profile].include?(base.name)
    flavors.each do |flavor, details|
      name = "#{base.name}-#{flavor}"
      next if configuration_list.build_configurations.any? { |config| config.name == name }
      config = project.new(Xcodeproj::Project::Object::XCBuildConfiguration)
      config.name = name
      config.build_settings = base.build_settings.dup
      config.base_configuration_reference = base.base_configuration_reference
      if target_kind == :runner
        display_name, bundle_id = details
        config.build_settings['PRODUCT_BUNDLE_IDENTIFIER'] = bundle_id
        config.build_settings['INFOPLIST_KEY_CFBundleDisplayName'] = display_name
        config.build_settings['INFOPLIST_KEY_CFBundleName'] = display_name
        config.build_settings['PRODUCT_NAME'] = display_name
      elsif target_kind == :tests
        _display_name, bundle_id = details
        config.build_settings['PRODUCT_BUNDLE_IDENTIFIER'] = "#{bundle_id}.RunnerTests"
      end
      configuration_list.build_configurations << config
    end
  end
end

add_flavor_configs(project, project.build_configuration_list, flavors, :project)
runner = project.targets.find { |target| target.name == 'Runner' }
raise 'Runner target missing' unless runner
add_flavor_configs(project, runner.build_configuration_list, flavors, :runner)
test_target = project.targets.find { |target| target.name == 'RunnerTests' }
add_flavor_configs(project, test_target.build_configuration_list, flavors, :tests) if test_target
project.save

scheme_dir = File.join(project_path, 'xcshareddata/xcschemes')
FileUtils.mkdir_p(scheme_dir)
runner_id = runner.uuid
tests_id = test_target&.uuid
flavors.each do |flavor, details|
  display_name, _bundle_id = details
  testable = tests_id ? <<~XML : ''
      <Testables>
         <TestableReference skipped="NO" parallelizable="YES">
            <BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="#{tests_id}" BuildableName="RunnerTests.xctest" BlueprintName="RunnerTests" ReferencedContainer="container:Runner.xcodeproj"/>
         </TestableReference>
      </Testables>
  XML
  macro = <<~XML
      <MacroExpansion>
         <BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="#{runner_id}" BuildableName="Runner.app" BlueprintName="Runner" ReferencedContainer="container:Runner.xcodeproj"/>
      </MacroExpansion>
  XML
  scheme = <<~XML
    <?xml version="1.0" encoding="UTF-8"?>
    <Scheme LastUpgradeVersion="1510" version="1.7">
       <BuildAction parallelizeBuildables="YES" buildImplicitDependencies="YES" buildConfiguration="Debug-#{flavor}">
          <BuildActionEntries>
             <BuildActionEntry buildForTesting="YES" buildForRunning="YES" buildForProfiling="YES" buildForArchiving="YES" buildForAnalyzing="YES">
                <BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="#{runner_id}" BuildableName="Runner.app" BlueprintName="Runner" ReferencedContainer="container:Runner.xcodeproj"/>
             </BuildActionEntry>
          </BuildActionEntries>
       </BuildAction>
       <TestAction buildConfiguration="Debug-#{flavor}" selectedDebuggerIdentifier="Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier="Xcode.DebuggerFoundation.Launcher.LLDB" shouldUseLaunchSchemeArgsEnv="YES">
    #{testable}#{macro}      </TestAction>
       <LaunchAction buildConfiguration="Debug-#{flavor}" selectedDebuggerIdentifier="Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier="Xcode.DebuggerFoundation.Launcher.LLDB" launchStyle="0" useCustomWorkingDirectory="NO" ignoresPersistentStateOnLaunch="NO" debugDocumentVersioning="YES" debugServiceExtension="internal" allowLocationSimulation="YES">
          <BuildableProductRunnable runnableDebuggingMode="0">
             <BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="#{runner_id}" BuildableName="Runner.app" BlueprintName="Runner" ReferencedContainer="container:Runner.xcodeproj"/>
          </BuildableProductRunnable>
       </LaunchAction>
       <ProfileAction buildConfiguration="Profile-#{flavor}" shouldUseLaunchSchemeArgsEnv="YES" savedToolIdentifier="" useCustomWorkingDirectory="NO" debugDocumentVersioning="YES">
          <BuildableProductRunnable runnableDebuggingMode="0">
             <BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="#{runner_id}" BuildableName="Runner.app" BlueprintName="Runner" ReferencedContainer="container:Runner.xcodeproj"/>
          </BuildableProductRunnable>
       </ProfileAction>
       <AnalyzeAction buildConfiguration="Debug-#{flavor}"/>
       <ArchiveAction buildConfiguration="Release-#{flavor}" revealArchiveInOrganizer="YES"/>
    </Scheme>
  XML
  File.write(File.join(scheme_dir, "#{flavor}.xcscheme"), scheme)
end
