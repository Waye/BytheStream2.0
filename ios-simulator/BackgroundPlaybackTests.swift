import XCTest

// Exercises the installed app without an attached debugger. No direct player method calls.
final class BackgroundPlaybackTests: XCTestCase {
    func testLocalAudioSurvivesHome() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launch()
        let test = app.buttons["试播本地录音"]
        XCTAssertTrue(test.waitForExistence(timeout: 20))
        let loaded = app.staticTexts["主日信息"]
        if !loaded.exists { _ = app.webViews.firstMatch.waitForExistence(timeout: 10) }
        test.tap()
        let pause = app.buttons["暂停"].firstMatch
        XCTAssertTrue(pause.waitForExistence(timeout: 12))
        let timeDisplay = app.staticTexts.matching(NSPredicate(format:"label BEGINSWITH %@", "原生音频 · ")).firstMatch
        XCTAssertTrue(timeDisplay.waitForExistence(timeout: 10))
        func elapsed() throws -> Int {
            let stamp = timeDisplay.label.suffix(5).split(separator:":").compactMap { Int($0) }
            guard stamp.count == 2 else { throw NSError(domain:"Unexpected time display",code:1) }
            return 60 * stamp[0] + stamp[1]
        }
        let began = try elapsed()
        let initial = XCTAttachment(screenshot:app.screenshot())
        initial.name = "初始播放"
        initial.lifetime = .keepAlways
        add(initial)
        XCUIDevice.shared.press(.home)
        XCTAssertTrue(app.wait(for:.runningBackground,timeout:5))
        Thread.sleep(forTimeInterval:12)
        XCTAssertEqual(app.state, .runningBackground)
        app.activate()
        XCTAssertTrue(app.wait(for:.runningForeground,timeout:5))
        XCTAssertTrue(timeDisplay.waitForExistence(timeout:5))
        let after = try elapsed()
        XCTAssertGreaterThanOrEqual(after-began,10,"Playback must advance in the background")
        let resumed = XCTAttachment(screenshot:app.screenshot())
        resumed.name = "从后台返回"
        resumed.lifetime = .keepAlways
        add(resumed)
        pause.tap()
        XCTAssertTrue(app.buttons["继续播放"].firstMatch.waitForExistence(timeout:5))
    }
}
