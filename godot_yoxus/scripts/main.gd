extends Node2D

## Self-assembling root scene bootstrapper for "Yoxuş: Qafqaz Rallisi" (Godot 4.6).
## Spawns SkyBackdrop (with Baku skyline + Bulvar horizon), Terrain, Vehicle, CameraRig,
## and HUD cleanly in code so Main.tscn opens and runs on F5 with zero missing-resource errors.

const TERRAIN_SCRIPT := preload("res://scripts/terrain.gd")
const VEHICLE_SCRIPT := preload("res://scripts/vehicle.gd")
const CAMERA_SCRIPT := preload("res://scripts/camera_rig.gd")
const HUD_SCRIPT := preload("res://scripts/hud.gd")
const BULVAR_BG_PATH := "res://assets/map_bulvar.jpg"

var _vehicle_node: Node2D = null
var _skyline_ctrl: Control = null
var _parallax_x: float = 0.0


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
	_vehicle_node = vehicle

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


func _process(_delta: float) -> void:
	if _vehicle_node != null and _skyline_ctrl != null:
		if _vehicle_node.has_method("get_chassis_global_position"):
			_parallax_x = _vehicle_node.get_chassis_global_position().x
		else:
			_parallax_x = _vehicle_node.global_position.x
		_skyline_ctrl.queue_redraw()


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


func _build_sky_backdrop() -> void:
	var sky_layer := CanvasLayer.new()
	sky_layer.name = "SkyBackdrop"
	sky_layer.layer = -10
	add_child(sky_layer)

	# 1. Warm Caspian sky gradient
	var grad := Gradient.new()
	grad.offsets = PackedFloat32Array([0.0, 0.52, 0.84, 1.0])
	grad.colors = PackedColorArray([
		Color(0.18, 0.44, 0.74, 1.0),
		Color(0.45, 0.72, 0.90, 1.0),
		Color(0.84, 0.87, 0.85, 1.0),
		Color(0.95, 0.84, 0.68, 1.0),
	])
	var grad_tex := GradientTexture2D.new()
	grad_tex.gradient = grad
	grad_tex.width = 64
	grad_tex.height = 256
	grad_tex.fill_from = Vector2(0.5, 0.0)
	grad_tex.fill_to = Vector2(0.5, 1.0)

	var sky_rect := TextureRect.new()
	sky_rect.name = "SkyGradient"
	sky_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	sky_rect.texture = grad_tex
	sky_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	sky_rect.stretch_mode = TextureRect.STRETCH_SCALE
	sky_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	sky_layer.add_child(sky_rect)

	# 2. Soft Baku Bulvar scenic backdrop photo blended into the sky
	var bulvar_tex := _load_texture(BULVAR_BG_PATH)
	if bulvar_tex != null:
		var photo_rect := TextureRect.new()
		photo_rect.name = "BakuBulvarBackdrop"
		photo_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
		photo_rect.texture = bulvar_tex
		photo_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		photo_rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
		photo_rect.modulate = Color(1.0, 1.0, 1.0, 0.34)
		photo_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
		sky_layer.add_child(photo_rect)

	# 3. Stylized parallax Baku skyline silhouette (Flame Towers, Maiden Tower, Absheron hills & Caspian sea)
	_skyline_ctrl = Control.new()
	_skyline_ctrl.name = "BakuSkylineParallax"
	_skyline_ctrl.set_anchors_preset(Control.PRESET_FULL_RECT)
	_skyline_ctrl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_skyline_ctrl.draw.connect(_draw_baku_skyline)
	sky_layer.add_child(_skyline_ctrl)


func _draw_baku_skyline() -> void:
	var sz := _skyline_ctrl.size
	if sz.x <= 1.0 or sz.y <= 1.0:
		return

	var horizon_y := sz.y * 0.72

	# Soft warm sun glow on upper-right Caspian sky
	var sun_center := Vector2(sz.x * 0.80, sz.y * 0.22)
	_skyline_ctrl.draw_circle(sun_center, 74.0, Color(1.0, 0.94, 0.76, 0.14))
	_skyline_ctrl.draw_circle(sun_center, 42.0, Color(1.0, 0.96, 0.84, 0.26))

	# Distant Absheron rolling hills (slow parallax)
	var hill_scroll := _parallax_x * 0.025
	var hill_pts := PackedVector2Array()
	var segs := 32
	for i in range(segs + 1):
		var t := float(i) / float(segs)
		var x := t * sz.x
		var wx := x + hill_scroll
		var hy := horizon_y - 38.0 - sin(wx * 0.0042) * 26.0 - cos(wx * 0.0095) * 12.0
		hill_pts.append(Vector2(x, hy))
	hill_pts.append(Vector2(sz.x, sz.y))
	hill_pts.append(Vector2(0.0, sz.y))
	_skyline_ctrl.draw_colored_polygon(hill_pts, Color(0.28, 0.42, 0.56, 0.34))

	# Repeating Baku skyline landmarks (medium-slow parallax)
	var tile_w := 1400.0
	var sky_scroll := fposmod(_parallax_x * 0.055, tile_w)
	var city_col := Color(0.16, 0.26, 0.38, 0.42)
	var accent_col := Color(0.95, 0.72, 0.36, 0.28)

	var start_base := -sky_scroll
	while start_base < sz.x + tile_w:
		# Flame Towers trio silhouette
		var ft_x := start_base + 340.0
		_draw_flame_tower(ft_x - 42.0, horizon_y - 8.0, 26.0, 128.0, -0.06, city_col, accent_col)
		_draw_flame_tower(ft_x, horizon_y - 8.0, 30.0, 162.0, 0.02, city_col, accent_col)
		_draw_flame_tower(ft_x + 44.0, horizon_y - 8.0, 24.0, 118.0, 0.08, city_col, accent_col)

		# Low-rise Old City / Bulvar buildings
		var bldg_specs := [
			[120.0, 44.0, 36.0], [172.0, 34.0, 52.0], [214.0, 56.0, 32.0],
			[455.0, 48.0, 42.0], [512.0, 38.0, 58.0], [560.0, 64.0, 34.0],
			[780.0, 42.0, 46.0], [830.0, 52.0, 38.0], [1080.0, 58.0, 44.0],
			[1146.0, 36.0, 62.0], [1192.0, 50.0, 36.0],
		]
		for b in bldg_specs:
			var bx := start_base + float(b[0])
			var bw := float(b[1])
			var bh := float(b[2])
			_skyline_ctrl.draw_rect(Rect2(bx, horizon_y - bh, bw, bh + 12.0), city_col)

		# Maiden Tower (Qız Qalası) cylindrical silhouette
		var mt_x := start_base + 675.0
		_skyline_ctrl.draw_rect(Rect2(mt_x, horizon_y - 68.0, 34.0, 74.0), city_col)
		_skyline_ctrl.draw_rect(Rect2(mt_x + 28.0, horizon_y - 64.0, 12.0, 68.0), city_col)

		# Baku Ferris Wheel (Şeytan Çarxı) silhouette on the boulevard
		var fw_center := Vector2(start_base + 965.0, horizon_y - 54.0)
		_skyline_ctrl.draw_arc(fw_center, 44.0, 0.0, TAU, 28, city_col, 3.0, true)
		_skyline_ctrl.draw_line(fw_center, Vector2(fw_center.x - 18.0, horizon_y + 4.0), city_col, 3.0, true)
		_skyline_ctrl.draw_line(fw_center, Vector2(fw_center.x + 18.0, horizon_y + 4.0), city_col, 3.0, true)

		start_base += tile_w

	# Caspian Sea band + subtle coastal horizon shimmer
	_skyline_ctrl.draw_rect(Rect2(0.0, horizon_y, sz.x, sz.y - horizon_y), Color(0.14, 0.36, 0.54, 0.44))
	_skyline_ctrl.draw_line(Vector2(0.0, horizon_y), Vector2(sz.x, horizon_y), Color(0.95, 0.90, 0.76, 0.38), 2.0)


func _draw_flame_tower(cx: float, base_y: float, half_w: float, height: float, lean: float, col: Color, glow: Color) -> void:
	var tip_x := cx + height * lean
	var pts := PackedVector2Array([
		Vector2(cx - half_w * 0.85, base_y),
		Vector2(cx - half_w, base_y - height * 0.42),
		Vector2(cx - half_w * 0.55 + height * lean * 0.6, base_y - height * 0.78),
		Vector2(tip_x, base_y - height),
		Vector2(cx + half_w * 0.62 + height * lean * 0.55, base_y - height * 0.72),
		Vector2(cx + half_w * 0.92, base_y - height * 0.36),
		Vector2(cx + half_w * 0.75, base_y),
	])
	_skyline_ctrl.draw_colored_polygon(pts, col)
	# Subtle warm flame-reflection vertical stripe
	_skyline_ctrl.draw_line(
		Vector2(cx, base_y - height * 0.14),
		Vector2(tip_x, base_y - height * 0.88),
		glow,
		2.0,
		true
	)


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
