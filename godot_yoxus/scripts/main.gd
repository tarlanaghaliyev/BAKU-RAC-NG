extends Node2D

## Self-assembling root scene bootstrapper for "Yoxuş: Qafqaz Rallisi" (Godot 4.2+).
## Spawns SkyBackdrop, Terrain, Vehicle, CameraRig, and HUD cleanly in code so
## Main.tscn opens and runs on F5 with zero missing-resource or UID errors.

const TERRAIN_SCRIPT := preload("res://scripts/terrain.gd")
const VEHICLE_SCRIPT := preload("res://scripts/vehicle.gd")
const CAMERA_SCRIPT := preload("res://scripts/camera_rig.gd")
const HUD_SCRIPT := preload("res://scripts/hud.gd")


func _ready() -> void:
	_ensure_input_actions()
	_build_sky_backdrop()

	var terrain := Node2D.new()
	terrain.name = "Terrain"
	terrain.set_script(TERRAIN_SCRIPT)
	add_child(terrain)

	var vehicle := Node2D.new()
	vehicle.name = "Vehicle"
	vehicle.position = Vector2(180.0, -140.0)
	vehicle.set_script(VEHICLE_SCRIPT)
	add_child(vehicle)

	var cam := Camera2D.new()
	cam.name = "CameraRig"
	cam.set_script(CAMERA_SCRIPT)
	cam.set("vehicle_path", NodePath("../Vehicle"))
	cam.set("terrain_path", NodePath("../Terrain"))
	add_child(cam)

	var hud := CanvasLayer.new()
	hud.name = "HUD"
	hud.layer = 10
	hud.set_script(HUD_SCRIPT)
	hud.set("vehicle_path", NodePath("../Vehicle"))
	hud.set("terrain_path", NodePath("../Terrain"))
	add_child(hud)


func _build_sky_backdrop() -> void:
	var sky_layer := CanvasLayer.new()
	sky_layer.name = "SkyBackdrop"
	sky_layer.layer = -10
	add_child(sky_layer)

	var sky := ColorRect.new()
	sky.name = "SkyGradient"
	sky.set_anchors_preset(Control.PRESET_FULL_RECT)
	sky.color = Color(0.29, 0.56, 0.82, 1.0)
	sky_layer.add_child(sky)

	var horizon := ColorRect.new()
	horizon.name = "HorizonGlow"
	horizon.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	horizon.offset_top = -340.0
	horizon.color = Color(0.75, 0.86, 0.94, 0.55)
	sky_layer.add_child(horizon)


func _ensure_input_actions() -> void:
	_bind_keys("gas", [KEY_D, KEY_RIGHT])
	_bind_keys("brake", [KEY_A, KEY_LEFT])
	_bind_keys("restart", [KEY_R])
	_bind_keys("pause", [KEY_ESCAPE, KEY_P])


func _bind_keys(action_name: String, keys: Array[Key]) -> void:
	if not InputMap.has_action(action_name):
		InputMap.add_action(action_name)
	if InputMap.action_get_events(action_name).is_empty():
		for k in keys:
			var ev := InputEventKey.new()
			ev.keycode = k
			InputMap.action_add_event(action_name, ev)
