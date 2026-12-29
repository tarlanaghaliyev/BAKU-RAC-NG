extends Node2D

## Auto-rigged "Klassik 07" HCR2-style 2D Physics Vehicle (Godot 4.2+).
## Reads res://assets/car_07/car_07_rig.json and loads all 6 Blender-rendered
## RGBA PNG parts automatically at _ready() with zero manual editor wiring.

signal telemetry_updated(distance_m: int, speed_kmh: int, rpm_norm: float, fuel_pct: float, coins: int)
signal run_ended(reason: String, distance_m: int, coins: int)
signal pickup_feedback(text: String, color: Color)

const RIG_JSON_PATH := "res://assets/car_07/car_07_rig.json"
const SPRITE_SCALE := 0.45 # 200 px/m (Blender) * 0.45 = 90 px/m (Godot)
const PIXELS_PER_METER := 90.0

@export var drive_torque: float = 28500.0
@export var front_assist_torque: float = 7500.0
@export var max_wheel_omega: float = 29.0
@export var brake_torque: float = 24000.0
@export var air_pitch_torque: float = 17500.0
@export var wheelie_torque: float = 5200.0
@export var spring_stiffness: float = 64.0
@export var spring_damping: float = 4.8

var chassis_body: RigidBody2D
var rear_wheel: RigidBody2D
var front_wheel: RigidBody2D
var driver_head_body: RigidBody2D

var _rig: Dictionary = {}
var _head_pivot_local: Vector2 = Vector2(-18.0, -32.4)
var _start_x: float = 0.0
var _spawn_pos: Vector2 = Vector2(180.0, -140.0)

var _touch_gas: bool = false
var _touch_brake: bool = false

var fuel: float = 100.0
var coins: int = 0
var max_distance_m: int = 0
var is_game_over: bool = false

var _upside_down_timer: float = 0.0
var _out_of_fuel_timer: float = 0.0
var _rpm_smooth: float = 0.08


func _ready() -> void:
	_spawn_pos = global_position
	_rig = _load_rig_json()
	_assemble_vehicle()
	_start_x = chassis_body.global_position.x


func _load_rig_json() -> Dictionary:
	var file := FileAccess.open(RIG_JSON_PATH, FileAccess.READ)
	if file == null:
		push_warning("Yoxus: Could not open %s, using fallback rig." % RIG_JSON_PATH)
		return {}
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	file.close()
	if typeof(parsed) == TYPE_DICTIONARY:
		return parsed
	return {}


func _load_texture(res_path: String) -> Texture2D:
	if ResourceLoader.exists(res_path):
		var res := ResourceLoader.load(res_path)
		if res is Texture2D:
			return res
	var abs_path := ProjectSettings.globalize_path(res_path)
	if FileAccess.file_exists(abs_path):
		var img := Image.new()
		if img.load(abs_path) == OK:
			return ImageTexture.create_from_image(img)
	return null


func _anchor_offset(key: String, fallback: Vector2) -> Vector2:
	if _rig.has("anchors") and _rig["anchors"].has(key):
		var arr: Array = _rig["anchors"][key].get("local_offset_px", [])
		if arr.size() >= 2:
			return Vector2(float(arr[0]), float(arr[1])) * SPRITE_SCALE
	return fallback


func _sprite_path(key: String, fallback: String) -> String:
	if _rig.has("sprites") and _rig["sprites"].has(key):
		return String(_rig["sprites"][key])
	return fallback


func _assemble_vehicle() -> void:
	var wheel_radius: float = float(_rig.get("wheel_radius_px", 68.0)) * SPRITE_SCALE
	var rear_pos: Vector2 = _anchor_offset("rear_wheel_center", Vector2(-110.7, 48.6))
	var front_pos: Vector2 = _anchor_offset("front_wheel_center", Vector2(110.7, 48.6))
	var rack_center: Vector2 = _anchor_offset("rack_center", Vector2(-21.6, -61.2))
	var torso_pos: Vector2 = _anchor_offset("driver_torso_anchor", Vector2(-18.0, -12.6))
	_head_pivot_local = _anchor_offset("driver_head_pivot", Vector2(-18.0, -32.4))

	# 1. Chassis RigidBody2D (Layer 2: Chassis, Mask 1: Terrain)
	chassis_body = RigidBody2D.new()
	chassis_body.name = "ChassisBody"
	chassis_body.mass = 11.5
	chassis_body.center_of_mass_mode = RigidBody2D.CENTER_OF_MASS_MODE_CUSTOM
	chassis_body.center_of_mass = Vector2(4.0, 22.0) # Low CoM for planted HCR2 feel
	chassis_body.linear_damp = 0.08
	chassis_body.angular_damp = 0.55
	chassis_body.collision_layer = 2
	chassis_body.collision_mask = 1
	chassis_body.contact_monitor = true
	chassis_body.max_contacts_reported = 4
	add_child(chassis_body)

	# Chassis CollisionPolygon2D (matches lower hull + cabin silhouette)
	var col_poly := CollisionPolygon2D.new()
	col_poly.polygon = PackedVector2Array([
		Vector2(-182, 42),
		Vector2(182, 42),
		Vector2(184, 2),
		Vector2(74, -4),
		Vector2(50, -56),
		Vector2(-94, -56),
		Vector2(-118, -4),
		Vector2(-184, 2),
	])
	chassis_body.add_child(col_poly)

	# Chassis Sprite2D
	var chassis_spr := Sprite2D.new()
	chassis_spr.name = "ChassisSprite"
	chassis_spr.texture = _load_texture(_sprite_path("chassis", "res://assets/car_07/chassis.png"))
	chassis_spr.scale = Vector2(SPRITE_SCALE, SPRITE_SCALE)
	chassis_spr.z_index = 1
	chassis_body.add_child(chassis_spr)

	# Driver Torso Sprite2D (inside open front driver window)
	var torso_spr := Sprite2D.new()
	torso_spr.name = "DriverTorsoSprite"
	torso_spr.texture = _load_texture(_sprite_path("driver_torso", "res://assets/car_07/driver_torso.png"))
	torso_spr.position = torso_pos
	torso_spr.scale = Vector2(SPRITE_SCALE, SPRITE_SCALE)
	torso_spr.z_index = 2
	chassis_body.add_child(torso_spr)

	# Roof Rack Sprite2D anchored to Blender rack_center
	var rack_spr := Sprite2D.new()
	rack_spr.name = "RoofRackSprite"
	rack_spr.texture = _load_texture(_sprite_path("roof_rack", "res://assets/car_07/roof_rack.png"))
	rack_spr.position = rack_center
	rack_spr.scale = Vector2(SPRITE_SCALE, SPRITE_SCALE)
	rack_spr.z_index = 2
	chassis_body.add_child(rack_spr)

	# 3 Sabirabad Watermelons nestled inside the wooden roof rack
	var melon_tex := _load_texture(_sprite_path("watermelon", "res://assets/car_07/watermelon.png"))
	var melon_offsets := [Vector2(-32.0, -7.0), Vector2(0.0, -9.0), Vector2(32.0, -7.0)]
	for i in range(melon_offsets.size()):
		var melon := Sprite2D.new()
		melon.name = "Watermelon_%d" % i
		melon.texture = melon_tex
		melon.position = rack_center + melon_offsets[i]
		melon.scale = Vector2(SPRITE_SCALE * 0.92, SPRITE_SCALE * 0.92)
		melon.z_index = 3
		chassis_body.add_child(melon)

	# 2. Physics-Bobbing Driver Head (PinJoint2D + restoring spring torque)
	driver_head_body = RigidBody2D.new()
	driver_head_body.name = "DriverHeadBody"
	driver_head_body.position = _head_pivot_local
	driver_head_body.mass = 0.22
	driver_head_body.gravity_scale = 0.65
	driver_head_body.angular_damp = 4.5
	driver_head_body.collision_layer = 0
	driver_head_body.collision_mask = 0
	add_child(driver_head_body)

	var head_col := CollisionShape2D.new()
	var head_circle := CircleShape2D.new()
	head_circle.radius = 12.0
	head_col.shape = head_circle
	driver_head_body.add_child(head_col)

	var head_spr := Sprite2D.new()
	head_spr.name = "DriverHeadSprite"
	head_spr.texture = _load_texture(_sprite_path("driver_head", "res://assets/car_07/driver_head.png"))
	head_spr.scale = Vector2(SPRITE_SCALE, SPRITE_SCALE)
	head_spr.z_index = 3
	driver_head_body.add_child(head_spr)

	var head_pin := PinJoint2D.new()
	head_pin.name = "DriverHeadPin"
	head_pin.position = _head_pivot_local
	head_pin.node_a = head_pin.get_path_to(chassis_body)
	head_pin.node_b = head_pin.get_path_to(driver_head_body)
	head_pin.softness = 0.15
	add_child(head_pin)

	# 3. Rear & Front Wheels (Layer 4: Wheels, Mask 1: Terrain)
	var wheel_tex := _load_texture(_sprite_path("wheel", "res://assets/car_07/wheel.png"))
	rear_wheel = _create_wheel("RearWheel", rear_pos, wheel_radius, wheel_tex)
	front_wheel = _create_wheel("FrontWheel", front_pos, wheel_radius, wheel_tex)

	_attach_suspension("Rear", rear_pos, rear_wheel)
	_attach_suspension("Front", front_pos, front_wheel)


func _create_wheel(wheel_name: String, local_pos: Vector2, radius: float, tex: Texture2D) -> RigidBody2D:
	var wheel := RigidBody2D.new()
	wheel.name = wheel_name
	wheel.position = local_pos
	wheel.mass = 2.1
	wheel.linear_damp = 0.04
	wheel.angular_damp = 0.35
	wheel.collision_layer = 4
	wheel.collision_mask = 1
	wheel.contact_monitor = true
	wheel.max_contacts_reported = 2

	var phys_mat := PhysicsMaterial.new()
	phys_mat.friction = 1.15
	phys_mat.bounce = 0.04
	wheel.physics_material_override = phys_mat
	add_child(wheel)

	var col := CollisionShape2D.new()
	var circle := CircleShape2D.new()
	circle.radius = radius
	col.shape = circle
	wheel.add_child(col)

	var spr := Sprite2D.new()
	spr.texture = tex
	spr.scale = Vector2(SPRITE_SCALE, SPRITE_SCALE)
	spr.z_index = 2
	wheel.add_child(spr)
	return wheel


func _attach_suspension(prefix: String, wheel_pos: Vector2, wheel_body: RigidBody2D) -> void:
	# GrooveJoint2D constrains wheel travel along chassis suspension axis
	var groove := GrooveJoint2D.new()
	groove.name = "%sGroove" % prefix
	groove.position = wheel_pos + Vector2(0.0, -10.0)
	groove.length = 24.0
	groove.initial_offset = 10.0
	groove.node_a = groove.get_path_to(chassis_body)
	groove.node_b = groove.get_path_to(wheel_body)
	add_child(groove)

	# DampedSpringJoint2D provides coil-spring + shock absorber
	var spring := DampedSpringJoint2D.new()
	spring.name = "%sSpring" % prefix
	spring.position = wheel_pos + Vector2(0.0, -28.0)
	spring.length = 28.0
	spring.rest_length = 28.0
	spring.stiffness = spring_stiffness
	spring.damping = spring_damping
	spring.node_a = spring.get_path_to(chassis_body)
	spring.node_b = spring.get_path_to(wheel_body)
	add_child(spring)


func set_touch_gas(active: bool) -> void:
	_touch_gas = active


func set_touch_brake(active: bool) -> void:
	_touch_brake = active


func get_chassis_global_position() -> Vector2:
	if chassis_body != null:
		return chassis_body.global_position
	return global_position


func get_chassis_linear_velocity() -> Vector2:
	if chassis_body != null:
		return chassis_body.linear_velocity
	return Vector2.ZERO


func collect_coin(value: int) -> void:
	if is_game_over:
		return
	coins += value
	pickup_feedback.emit("+%d Qəpik" % value, Color(1.0, 0.86, 0.25))


func collect_fuel() -> void:
	if is_game_over:
		return
	fuel = 100.0
	_out_of_fuel_timer = 0.0
	pickup_feedback.emit("+BENZİN!", Color(0.32, 0.96, 0.45))


func reset_vehicle() -> void:
	get_tree().paused = false
	is_game_over = false
	fuel = 100.0
	coins = 0
	max_distance_m = 0
	_upside_down_timer = 0.0
	_out_of_fuel_timer = 0.0
	_rpm_smooth = 0.08
	_touch_gas = false
	_touch_brake = false

	# Clear and cleanly rebuild physics bodies so joints start with zero residual impulse
	for child in get_children():
		child.queue_free()

	global_position = _spawn_pos
	call_deferred("_finish_reset")


func _finish_reset() -> void:
	_assemble_vehicle()
	_start_x = chassis_body.global_position.x
	telemetry_updated.emit(0, 0, 0.08, 100.0, 0)


func _physics_process(delta: float) -> void:
	if chassis_body == null or rear_wheel == null or front_wheel == null:
		return

	if Input.is_action_just_pressed("restart"):
		var terrain := get_parent().get_node_or_null("Terrain")
		if terrain and terrain.has_method("reset_terrain"):
			terrain.reset_terrain()
		reset_vehicle()
		return

	var gas_pressed := _touch_gas or Input.is_action_pressed("gas")
	var brake_pressed := _touch_brake or Input.is_action_pressed("brake")

	var rear_grounded := rear_wheel.get_contact_count() > 0
	var front_grounded := front_wheel.get_contact_count() > 0
	var any_grounded := rear_grounded or front_grounded

	if not is_game_over:
		# Fuel drain (gentle idle + active gas burn)
		if fuel > 0.0:
			var burn := 0.35 + (2.35 if gas_pressed else 0.0)
			fuel = maxf(0.0, fuel - burn * delta)

		var can_drive := fuel > 0.0
		if can_drive and gas_pressed:
			if rear_wheel.angular_velocity < max_wheel_omega:
				rear_wheel.apply_torque(drive_torque)
			if front_wheel.angular_velocity < max_wheel_omega:
				front_wheel.apply_torque(front_assist_torque)
			# Classic RWD slight nose-lift reaction when grounded
			if rear_grounded:
				chassis_body.apply_torque(-wheelie_torque)
		elif brake_pressed:
			if rear_wheel.angular_velocity > -max_wheel_omega * 0.65:
				rear_wheel.apply_torque(-brake_torque)
			if front_wheel.angular_velocity > -max_wheel_omega * 0.65:
				front_wheel.apply_torque(-brake_torque * 0.65)

		# Responsive HCR2 mid-air pitch control (Gas = nose up / backflip, Brake = nose down)
		if not any_grounded:
			if gas_pressed:
				chassis_body.apply_torque(-air_pitch_torque)
			if brake_pressed:
				chassis_body.apply_torque(air_pitch_torque)
			# Clamp chaotic angular velocity so flips feel smooth & controllable
			chassis_body.angular_velocity = clampf(chassis_body.angular_velocity, -5.2, 5.2)

		# Restoring neck spring for physics-bobbing driver head
		if driver_head_body != null:
			var angle_diff := wrapf(chassis_body.rotation - driver_head_body.rotation, -PI, PI)
			driver_head_body.apply_torque(angle_diff * 460.0 - driver_head_body.angular_velocity * 14.0)

		# Track distance (m)
		var dist_m := int(maxf(0.0, (chassis_body.global_position.x - _start_x) / PIXELS_PER_METER))
		if dist_m > max_distance_m:
			max_distance_m = dist_m

		# Crash detection (upside-down roof contact)
		var up_dot := Vector2.UP.rotated(chassis_body.rotation).dot(Vector2.UP)
		if up_dot < -0.35 and chassis_body.get_contact_count() > 0:
			_upside_down_timer += delta
			if _upside_down_timer >= 0.65:
				_trigger_game_over("QƏZA!")
		else:
			_upside_down_timer = maxf(0.0, _upside_down_timer - delta * 2.0)

		# Out-of-fuel detection
		if fuel <= 0.0 and absf(chassis_body.linear_velocity.x) < 35.0:
			_out_of_fuel_timer += delta
			if _out_of_fuel_timer >= 2.0:
				_trigger_game_over("BENZİN BİTDİ!")
		else:
			_out_of_fuel_timer = 0.0

	# Telemetry emission
	var speed_mps := absf(chassis_body.linear_velocity.x) / PIXELS_PER_METER
	var speed_kmh := int(round(speed_mps * 3.6))
	var target_rpm := clampf(absf(rear_wheel.angular_velocity) / max_wheel_omega, 0.08, 1.0)
	if gas_pressed and fuel > 0.0 and not is_game_over:
		target_rpm = maxf(target_rpm, 0.35)
	_rpm_smooth = lerpf(_rpm_smooth, target_rpm, clampf(delta * 8.0, 0.0, 1.0))

	telemetry_updated.emit(max_distance_m, speed_kmh, _rpm_smooth, fuel, coins)


func _trigger_game_over(reason: String) -> void:
	if is_game_over:
		return
	is_game_over = true
	run_ended.emit(reason, max_distance_m, coins)
