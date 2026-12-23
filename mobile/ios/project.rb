require 'xcodeproj'
Dir.chdir(__dir__)
p = Xcodeproj::Project.new('StreamReader.xcodeproj')
target = p.new_target(:application, 'StreamReader', :ios, '16.0')
group = p.main_group
play = '../../xishuipang-flat/modules/stream-playback/ios'
target.add_file_references(['Reader.swift','Media.swift',play+'/StreamPlayer.swift'].map{|s|group.new_file(s)})
site = group.new_file('../Site')
site.last_known_file_type = 'folder'
tracks=[]
art=['Streamlyre.jpg','Streampulpit.jpg','Streamsheep.jpg'].map{|s|play+'/'+s}
target.resources_build_phase.add_file_reference(site)
(tracks+art).each{|s|target.resources_build_phase.add_file_reference(group.new_file(s))}
target.build_configurations.each do |config|
 config.build_settings.merge!({'TARGETED_DEVICE_FAMILY'=>'1,2','PRODUCT_BUNDLE_IDENTIFIER'=>'com.xishuipang.reader','PRODUCT_NAME'=>'StreamReader','INFOPLIST_FILE'=>'Info.plist','SWIFT_VERSION'=>'5.0','SUPPORTED_PLATFORMS'=>'iphoneos iphonesimulator','SDKROOT'=>'iphoneos','CODE_SIGN_STYLE'=>'Automatic','SUPPORTS_MACCATALYST'=>'NO','ENABLE_USER_SCRIPT_SANDBOXING'=>'YES','SWIFT_STRICT_CONCURRENCY'=>'minimal','ASSETCATALOG_COMPILER_APPICON_NAME'=>''})
end
p.files.each do |f|
 next unless f.path.end_with?('Foundation.framework')
 f.path='System/Library/Frameworks/Foundation.framework'
 f.source_tree='SDKROOT'
end
p.save
scheme=Xcodeproj::XCScheme.new
scheme.configure_with_targets(target,nil,launch_target:true)
scheme.launch_action.launch_style='0' if scheme.launch_action.respond_to?(:launch_style=)
scheme.save_as(p.path,'StreamReader',true)
load File.join(__dir__, 'release-settings.rb')
