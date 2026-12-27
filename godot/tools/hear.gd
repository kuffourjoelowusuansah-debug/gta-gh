extends Node
## How loud, and how much treble, a sound has in each kind of air.
func _ready() -> void:
	Sound.root = self
	var c := Camera3D.new(); add_child(c); c.make_current()
	Sound._world()
	var an := AudioEffectSpectrumAnalyzer.new(); AudioServer.add_bus_effect(0, an)
	for k: String in ["", "room", "car", "none"]:
		Sound.air(k)
		for n: String in ["pistol-1", "step-wood-4", "bed-night"]:
			Sound.at(n, Vector3(0, 0, -4), 0)
			var sp: AudioEffectSpectrumAnalyzerInstance = AudioServer.get_bus_effect_instance(0, AudioServer.get_bus_effect_count(0) - 1)
			var lo := 0.0; var hi := 0.0
			var t := Time.get_ticks_msec()
			while Time.get_ticks_msec() - t < 700:
				await get_tree().process_frame
				lo = maxf(lo, sp.get_magnitude_for_frequency_range(60, 1500).length()); hi = maxf(hi, sp.get_magnitude_for_frequency_range(5000, 14000).length())
			print("hear %-6s %-12s low %.1f dB  high %.1f dB" % [k, n, linear_to_db(lo + 1e-6), linear_to_db(hi + 1e-6)])
			for a in get_children(): if a is AudioStreamPlayer3D: a.queue_free()
	get_tree().quit()
