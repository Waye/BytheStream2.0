# Apply to the existing project without rewriting the user's debug signing settings.
require 'xcodeproj'
Dir.chdir(__dir__)
p = Xcodeproj::Project.open('StreamReader.xcodeproj')
target = p.targets.find { |t| t.name=='StreamReader' }
phase = target.resources_build_phase
group = p.main_group
site = p.files.find { |f| f.name=='Site' || f.path=='../Site' }
site.name='Site'
site.path='$(STREAM_SITE)'
['Assets.xcassets','PrivacyInfo.xcprivacy'].each do |s|
  ref=p.files.find { |f| f.path==s } || group.new_file(s)
  phase.add_file_reference(ref,true)
end
debug_team = target.build_configurations.find { |cfg| cfg.name=='Debug' }.build_settings['DEVELOPMENT_TEAM']
target.build_configurations.each do |cfg|
  release=cfg.name=='Release'
  s=cfg.build_settings
  s['STREAM_SITE']=release ? '../build/release/Site' : '../Site'
  s['INFOPLIST_FILE']=release ? 'Release.plist' : 'Info.plist'
  s['ASSETCATALOG_COMPILER_APPICON_NAME']='AppIcon'
  s.delete('ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME')
  s.delete('DEVELOPMENT_TEAM') if release && debug_team && s['DEVELOPMENT_TEAM']==debug_team
end
p.save
