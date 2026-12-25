# add-tests.rb watch|phone: adds a UI test target to the generated project. Only on the check's Mac: the app that
# goes to TestFlight never has it.
require "xcodeproj"

kind = ARGV.fetch(0)
path = Dir["ios/*.xcodeproj"].first
project = Xcodeproj::Project.open(path)
app = project.targets.find { |t| t.name == (kind == "watch" ? "AlterWatch" : File.basename(path, ".xcodeproj")) } or abort "No target for #{kind}"
name = "#{kind.capitalize}Tests"

if kind == "watch"
  # Without the iPhone app beside it, the simulator only runs a watch app that says it can be alone.
  app.build_configurations.each do |config|
    config.build_settings.delete("INFOPLIST_KEY_WKCompanionAppBundleIdentifier")
    config.build_settings["INFOPLIST_KEY_WKWatchOnly"] = "YES"
  end
end

tests = project.new_target(:ui_test_bundle, name, kind == "watch" ? :watchos : :ios, kind == "watch" ? "10.0" : "17.0")
tests.build_configurations.each do |config|
  config.build_settings.merge!(
    "PRODUCT_BUNDLE_IDENTIFIER" => "com.kkiy.alterrebirth.#{kind}tests",
    "PRODUCT_NAME" => name,
    "GENERATE_INFOPLIST_FILE" => "YES",
    "SWIFT_VERSION" => "5.0",
    "TARGETED_DEVICE_FAMILY" => kind == "watch" ? "4" : "1",
    "TEST_TARGET_NAME" => app.name,
  )
end
files = ["#{name}.swift"]
# The watch face can't be opened by a test: its drawings are photographed on their own.
files += ["FaceTests.swift", "../../targets/watch-face/FaceViews.swift"] if kind == "watch"
tests.add_file_references(files.map { |f| project.main_group.new_file(File.expand_path(f, __dir__)) })
tests.add_dependency(app)
attributes = project.root_object.attributes["TargetAttributes"] ||= {}
attributes[tests.uuid] = { "TestTargetID" => app.uuid }
project.save

scheme = Xcodeproj::XCScheme.new
scheme.add_build_target(app)
scheme.add_test_target(tests)
scheme.set_launch_target(app)
scheme.save_as(path, name)
