require 'xcodeproj'
Dir.chdir(__dir__)
p = Xcodeproj::Project.new('StreamCheck.xcodeproj')
target = p.new_target(:application, 'StreamCheck', :ios, '16.0')
group = p.main_group
play = '../xishuipang-flat/modules/stream-playback/ios'
target.add_file_references(['SimulatorHost.swift',play+'/StreamPlayer.swift'].map{|s|group.new_file(s)})
site = group.new_file('Site')
site.last_known_file_type = 'folder'
tracks=['../xishuipang-flat/tts/output/_welcome.mp3','../xishuipang-flat/tts/output/volume_85/11_li_s.mp3']
art=['Streamlyre.jpg','Streampulpit.jpg','Streamsheep.jpg'].map{|s|play+'/'+s}
target.resources_build_phase.add_file_reference(site)
(tracks+art).each{|s|target.resources_build_phase.add_file_reference(group.new_file(s))}
target.build_configurations.each do |config|
 config.build_settings.merge!({'TARGETED_DEVICE_FAMILY'=>'1,2','PRODUCT_BUNDLE_IDENTIFIER'=>'com.xishuipang.simulatorcheck','PRODUCT_NAME'=>'StreamCheck','INFOPLIST_FILE'=>'Info.plist','SWIFT_VERSION'=>'5.0','SUPPORTED_PLATFORMS'=>'iphoneos iphonesimulator','SDKROOT'=>'iphoneos','CODE_SIGN_STYLE'=>'Automatic','SUPPORTS_MACCATALYST'=>'NO','ENABLE_USER_SCRIPT_SANDBOXING'=>'YES','SWIFT_STRICT_CONCURRENCY'=>'minimal','ASSETCATALOG_COMPILER_APPICON_NAME'=>''})
end
tests = p.new_target(:ui_test_bundle,'BackgroundPlaybackTests',:ios,'16.0')
tests.add_dependency(target)
tests.add_file_references([group.new_file('BackgroundPlaybackTests.swift')])
tests.build_configurations.each do |config|
 config.build_settings.merge!({'TARGETED_DEVICE_FAMILY'=>'1,2','TEST_TARGET_NAME'=>'StreamCheck','PRODUCT_BUNDLE_IDENTIFIER'=>'com.xishuipang.simulatorcheck.uitests','GENERATE_INFOPLIST_FILE'=>'YES','SWIFT_VERSION'=>'5.0','SUPPORTED_PLATFORMS'=>'iphoneos iphonesimulator','SDKROOT'=>'iphoneos','CODE_SIGN_STYLE'=>'Automatic'})
end
p.files.each do |f|
 next unless f.path.end_with?('Foundation.framework')
 f.path='System/Library/Frameworks/Foundation.framework'
 f.source_tree='SDKROOT'
end
p.save
scheme=Xcodeproj::XCScheme.new
scheme.configure_with_targets(target,tests,launch_target:true)
scheme.launch_action.launch_style='0' if scheme.launch_action.respond_to?(:launch_style=)
scheme.save_as(p.path,'StreamCheck',true)
