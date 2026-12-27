import AVFoundation
import Foundation

@MainActor
final class TurnSpeaker: NSObject, @preconcurrency AVSpeechSynthesizerDelegate {
    static let shared = TurnSpeaker()
    private let synth = AVSpeechSynthesizer()
    private var enabled = false
    private var stages = [Int: Int]()
    private var current: AVSpeechUtterance?
    private var active = false
    private var previous = -1

    override init() {
        super.init()
        synth.delegate = self
    }

    func configure(_ value: Bool) {
        enabled = value
        reset()
    }
    func reset() {
        stages.removeAll()
        previous = -1
        silence()
    }
    func silence() {
        current = nil
        synth.stopSpeaking(at: .immediate)
        releaseAudio()
    }
    private func releaseAudio() {
        guard active else { return }
        active = false
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        if current === utterance { current = nil; releaseAudio() }
    }
    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
        if current === utterance { current = nil; releaseAudio() }
    }
    func receive(_ msg: [String: Any]) {
        switch msg["op"] as? String {
        case "enable": configure(msg["on"] as? Bool == true)
        case "pause": silence()
        case "cue":
            guard let index = msg["index"] as? Int, let action = msg["action"] as? String,
                  let feet = msg["feet"] as? Double, let speed = msg["speed"] as? Double else { return }
            announce(index, action, feet, speed)
        default: break
        }
    }
    func announce(_ index: Int, _ action: String, _ feet: Double, _ speed: Double) {
        guard enabled, feet.isFinite, feet >= 0, feet < 10000000, !action.isEmpty, index >= previous else { return }
        let stage = feet <= max(95,min(340,speed*13)) ? 3 : feet <= 550 ? 2 : feet <= 1500 ? 1 : 0
        if index > previous {
            if current != nil { silence() }
            previous = index
        }
        guard stage > (stages[index] ?? -1) else { return }
        if stage != 3 && current != nil { return }
        let distance = feet >= 1056 ? String(format: "%.1f miles", feet/5280) : "\(Int((feet/50).rounded())*50) feet"
        let phrase = (stage == 3 ? "" : "In \(distance), ") + String(action.prefix(145))
        let item = AVSpeechUtterance(string: phrase)
        item.voice = AVSpeechSynthesisVoice(language: "en-US")
        item.rate = 0.49
        if current != nil { silence() }
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playback, mode: .voicePrompt, options: [.duckOthers, .interruptSpokenAudioAndMixWithOthers])
            try session.setActive(true)
            active = true
        } catch { releaseAudio() }
        stages[index] = stage
        current = item
        synth.speak(item)
    }
}
