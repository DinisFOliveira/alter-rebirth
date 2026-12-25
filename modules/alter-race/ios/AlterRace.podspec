Pod::Spec.new do |s|
  s.name           = 'AlterRace'
  s.version        = '1.0.0'
  s.summary        = 'Tells you that a friend passed you'
  s.description    = 'Asks the leaderboard now and then while the app is closed, and says so when a friend did more sets this week than you'
  s.author         = ''
  s.homepage       = 'https://github.com/DinisFOliveira/alter-rebirth'
  s.license        = { type: 'UNLICENSED' }
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'BackgroundTasks', 'Security', 'UserNotifications'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
