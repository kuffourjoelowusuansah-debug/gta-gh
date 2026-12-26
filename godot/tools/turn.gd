extends Node3D
## How quickly the car turns: degrees in the first half second, tilt and slip at full lock.
func _ready() -> void:
	var f := StaticBody3D.new(); var cs := CollisionShape3D.new(); var b := BoxShape3D.new(); b.size = Vector3(4000, 2, 4000); cs.shape = b; cs.position.y = -1; f.add_child(cs); add_child(f)
	Sound.root = self
	for v in [8.0, 15.0, 25.0, 38.0]:
		for hb in [false, true]:
			var c := Car.make(Color.RED, Color.BLACK, Color.RED); add_child(c); c.position.y = 0.05; c.set_driven(true)
			for i in 30: await get_tree().physics_frame
			c.linear_velocity = Vector3(0, 0, v); c.throttle = 0.5
			for i in 10: await get_tree().physics_frame
			var h := c.rotation.y; c.steer = 1; c.handbrake = hb; var o := ""; var tilt := 0.0; var slip := 0.0; var total := 0.0; var last := h
			for i in 90:
				await get_tree().physics_frame
				total += -angle_difference(last, c.rotation.y); last = c.rotation.y
				tilt = maxf(tilt, rad_to_deg(acos(clampf(c.basis.y.y, -1, 1))))
				var lv := c.global_basis.inverse() * c.linear_velocity; slip = maxf(slip, rad_to_deg(absf(atan2(lv.x, absf(lv.z)))))
				if i == 14 or i == 29 or i == 89: o += "%.0f " % rad_to_deg(total)
			c.steer = 0; c.handbrake = false
			for i in 30: await get_tree().physics_frame
			print("%.0f km/h%s  degrees after .25 .5 1.5s: %s tilt %.0f slip %.0f, after letting go still turning %.1f deg/s, speed %.0f" % [v * 3.6, " drift" if hb else "", o, tilt, slip, rad_to_deg(c.angular_velocity.y), c.speed * 3.6])
			c.queue_free()
	get_tree().quit()
