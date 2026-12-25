Pod::Spec.new do |s|
  s.name           = 'AlterShortcuts'
  s.version        = '1.0.0'
  s.summary        = 'What automations in the Shortcuts app tell Alter Rebirth'
  s.description    = 'Counts the time in other apps against your limit and keeps the payments and workout starts that come in, without opening the app'
  s.author         = ''
  s.homepage       = 'https://github.com/DinisFOliveira/alter-rebirth'
  s.license        = { type: 'UNLICENSED' }
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.dependency 'ExpoNotifications'
  s.frameworks = 'UserNotifications'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
