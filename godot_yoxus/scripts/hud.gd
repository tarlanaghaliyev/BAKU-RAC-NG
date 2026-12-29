extends CanvasLayer

## Clean frameless mobile landscape HUD for Yoxuş: Qafqaz Rallisi (Godot 4.6).
## Top-left: frosted Fuel bar, Coins, Distance (m)
## Top-right: Pause & Restart buttons
## Bottom-left / Bottom-right: reliable mouse + multi-touch ƏYLƏC (Brake) & QAZ (Gas) pedals
## Bottom-center: compact analog Speed / RPM gauge

@export var vehicle_path: NodePath
@export var terrain_path: NodePath

var _vehicle: Node = null
var _terrain: Node = null

var _fuel_bar: ProgressBar
var _coins_lbl: Label
var _dist_lbl: Label
var _toast_lbl: Label
var _toast_timer: float = 0.0

var _brake_btn: Button
var _gas_btn: Button
var _brake_pointers: Dictionary = {}
var _gas_pointers: Dictionary = {}

var _gauge_control: Control
var _speed_kmh: int = 0
var _rpm_norm: float = 0.08

var _overlay_bg: ColorRect
var _overlay_title: Label
var _overlay_stats: Label
var _resume_btn: Button


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	if vehicle_path != NodePath(""):
		_vehicle = get_node_or_null(vehicle_path)
	if terrain_path != NodePath(""):
		_terrain = get_node_or_null(terrain_path)

	_build_hud()

	if _vehicle != null:
		if _vehicle.has_signal("telemetry_updated"):
			_vehicle.telemetry_updated.connect(_on_telemetry_updated)
		if _vehicle.has_signal("run_ended"):
			_vehicle.run_ended.connect(_on_run_ended)
		if _vehicle.has_signal("pickup_feedback"):
			_vehicle.pickup_feedback.connect(_on_pickup_feedback)


func _input(event: InputEvent) -> void:
	# Global release safety net: if the user releases mouse or finger after dragging
	# off a pedal button, guarantee the pedal is never left stuck down.
	if event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_LEFT and not mb.pressed:
			var changed := false
			if _gas_pointers.erase(-1) or _gas_pointers.erase(-2):
				changed = true
			if _brake_pointers.erase(-1) or _brake_pointers.erase(-2):
				changed = true
			if changed:
				_sync_pedal_states()
	elif event is InputEventScreenTouch:
		var st := event as InputEventScreenTouch
		if not st.pressed:
			var changed := false
			if _gas_pointers.erase(st.index):
				changed = true
			if _brake_pointers.erase(st.index):
				changed = true
			if changed:
				_sync_pedal_states()


func _process(delta: float) -> void:
	if Input.is_action_just_pressed("pause"):
		if _vehicle != null and not _vehicle.get("is_game_over"):
			_toggle_pause()

	if _toast_timer > 0.0:
		_toast_timer -= delta
		_toast_lbl.modulate.a = clampf(_toast_timer * 1.5, 0.0, 1.0)
	else:
		_toast_lbl.visible = false

	if _gauge_control != null:
		_gauge_control.queue_redraw()


func _build_hud() -> void:
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)

	# --- TOP-LEFT: Frosted Fuel / Coins / Distance stack ---
	var tl_panel := PanelContainer.new()
	tl_panel.position = Vector2(20, 16)
	var tl_style := StyleBoxFlat.new()
	tl_style.bg_color = Color(0.05, 0.08, 0.14, 0.72)
	tl_style.border_color = Color(1.0, 1.0, 1.0, 0.16)
	tl_style.set_border_width_all(1)
	tl_style.set_corner_radius_all(12)
	tl_style.content_margin_left = 14
	tl_style.content_margin_right = 14
	tl_style.content_margin_top = 10
	tl_style.content_margin_bottom = 10
	tl_panel.add_theme_stylebox_override("panel", tl_style)
	root.add_child(tl_panel)

	var tl_vbox := VBoxContainer.new()
	tl_vbox.add_theme_constant_override("separation", 6)
	tl_panel.add_child(tl_vbox)

	var fuel_row := HBoxContainer.new()
	fuel_row.add_theme_constant_override("separation", 8)
	tl_vbox.add_child(fuel_row)

	var fuel_lbl := Label.new()
	fuel_lbl.text = "BENZİN"
	fuel_lbl.add_theme_font_size_override("font_size", 13)
	fuel_lbl.add_theme_color_override("font_color", Color(0.95, 0.97, 1.0))
	_style_label_shadow(fuel_lbl)
	fuel_row.add_child(fuel_lbl)

	_fuel_bar = ProgressBar.new()
	_fuel_bar.custom_minimum_size = Vector2(148, 16)
	_fuel_bar.min_value = 0.0
	_fuel_bar.max_value = 100.0
	_fuel_bar.value = 100.0
	_fuel_bar.show_percentage = false
	var bar_bg := StyleBoxFlat.new()
	bar_bg.bg_color = Color(0.14, 0.17, 0.23, 0.90)
	bar_bg.set_corner_radius_all(6)
	var bar_fill := StyleBoxFlat.new()
	bar_fill.bg_color = Color(0.18, 0.84, 0.42, 1.0)
	bar_fill.set_corner_radius_all(6)
	_fuel_bar.add_theme_stylebox_override("background", bar_bg)
	_fuel_bar.add_theme_stylebox_override("fill", bar_fill)
	fuel_row.add_child(_fuel_bar)

	var stats_row := HBoxContainer.new()
	stats_row.add_theme_constant_override("separation", 18)
	tl_vbox.add_child(stats_row)

	_dist_lbl = Label.new()
	_dist_lbl.text = "0 m"
	_dist_lbl.add_theme_font_size_override("font_size", 19)
	_dist_lbl.add_theme_color_override("font_color", Color(1.0, 1.0, 1.0))
	_style_label_shadow(_dist_lbl)
	stats_row.add_child(_dist_lbl)

	_coins_lbl = Label.new()
	_coins_lbl.text = "🪙 0"
	_coins_lbl.add_theme_font_size_override("font_size", 19)
	_coins_lbl.add_theme_color_override("font_color", Color(1.0, 0.86, 0.26))
	_style_label_shadow(_coins_lbl)
	stats_row.add_child(_coins_lbl)

	# --- TOP-CENTER: Floating pickup toast ---
	_toast_lbl = Label.new()
	_toast_lbl.set_anchors_preset(Control.PRESET_CENTER_TOP)
	_toast_lbl.offset_left = -160
	_toast_lbl.offset_right = 160
	_toast_lbl.offset_top = 24
	_toast_lbl.offset_bottom = 60
	_toast_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_toast_lbl.add_theme_font_size_override("font_size", 26)
	_style_label_shadow(_toast_lbl)
	_toast_lbl.visible = false
	root.add_child(_toast_lbl)

	# --- TOP-RIGHT: Pause & Restart ---
	var tr_box := HBoxContainer.new()
	tr_box.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	tr_box.offset_left = -220
	tr_box.offset_right = -20
	tr_box.offset_top = 16
	tr_box.offset_bottom = 58
	tr_box.alignment = BoxContainer.ALIGNMENT_END
	tr_box.add_theme_constant_override("separation", 10)
	root.add_child(tr_box)

	var pause_btn := _make_pill_button("⏸ Fasilə", Color(0.08, 0.12, 0.20, 0.80))
	pause_btn.pressed.connect(_toggle_pause)
	tr_box.add_child(pause_btn)

	var restart_btn := _make_pill_button("↻", Color(0.08, 0.12, 0.20, 0.80))
	restart_btn.custom_minimum_size = Vector2(46, 40)
	restart_btn.pressed.connect(_on_restart_pressed)
	tr_box.add_child(restart_btn)

	# --- BOTTOM-LEFT: Brake Pedal (ƏYLƏC) ---
	_brake_btn = _make_pedal_button("ƏYLƏC\n[A / ←]", Color(0.78, 0.16, 0.18, 0.88), Color(1.0, 0.48, 0.48, 0.72))
	_brake_btn.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	_brake_btn.offset_left = 26
	_brake_btn.offset_top = -126
	_brake_btn.offset_right = 192
	_brake_btn.offset_bottom = -22
	_wire_pedal_button(_brake_btn, false)
	root.add_child(_brake_btn)

	# --- BOTTOM-RIGHT: Gas Pedal (QAZ) ---
	_gas_btn = _make_pedal_button("QAZ\n[D / →]", Color(0.12, 0.66, 0.30, 0.90), Color(0.46, 0.96, 0.62, 0.78))
	_gas_btn.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	_gas_btn.offset_left = -192
	_gas_btn.offset_top = -126
	_gas_btn.offset_right = -26
	_gas_btn.offset_bottom = -22
	_wire_pedal_button(_gas_btn, true)
	root.add_child(_gas_btn)

	# --- BOTTOM-CENTER: Compact Analog Speed / RPM Dial ---
	_gauge_control = Control.new()
	_gauge_control.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	_gauge_control.offset_left = -74
	_gauge_control.offset_right = 74
	_gauge_control.offset_top = -132
	_gauge_control.offset_bottom = -14
	_gauge_control.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_gauge_control.draw.connect(_draw_speed_gauge)
	root.add_child(_gauge_control)

	# --- PAUSE / GAME OVER MODAL OVERLAY ---
	_overlay_bg = ColorRect.new()
	_overlay_bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	_overlay_bg.color = Color(0.03, 0.05, 0.10, 0.74)
	_overlay_bg.visible = false
	root.add_child(_overlay_bg)

	var card := PanelContainer.new()
	card.set_anchors_preset(Control.PRESET_CENTER)
	card.offset_left = -195
	card.offset_right = 195
	card.offset_top = -125
	card.offset_bottom = 125
	var card_style := StyleBoxFlat.new()
	card_style.bg_color = Color(0.09, 0.13, 0.21, 0.96)
	card_style.border_color = Color(0.95, 0.78, 0.24, 0.80)
	card_style.set_border_width_all(2)
	card_style.set_corner_radius_all(18)
	card_style.content_margin_left = 24
	card_style.content_margin_right = 24
	card_style.content_margin_top = 22
	card_style.content_margin_bottom = 22
	card.add_theme_stylebox_override("panel", card_style)
	_overlay_bg.add_child(card)

	var vbox := VBoxContainer.new()
	vbox.alignment = BoxContainer.ALIGNMENT_CENTER
	vbox.add_theme_constant_override("separation", 14)
	card.add_child(vbox)

	_overlay_title = Label.new()
	_overlay_title.text = "FASİLƏ"
	_overlay_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_overlay_title.add_theme_font_size_override("font_size", 30)
	_overlay_title.add_theme_color_override("font_color", Color(1.0, 0.86, 0.28))
	vbox.add_child(_overlay_title)

	_overlay_stats = Label.new()
	_overlay_stats.text = ""
	_overlay_stats.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_overlay_stats.add_theme_font_size_override("font_size", 18)
	_overlay_stats.add_theme_color_override("font_color", Color(0.92, 0.95, 0.98))
	vbox.add_child(_overlay_stats)

	_resume_btn = _make_pill_button("Davam et", Color(0.14, 0.64, 0.34, 0.95))
	_resume_btn.custom_minimum_size = Vector2(220, 44)
	_resume_btn.pressed.connect(_toggle_pause)
	vbox.add_child(_resume_btn)

	var retry_btn := _make_pill_button("Yenidən başla", Color(0.86, 0.56, 0.12, 0.95))
	retry_btn.custom_minimum_size = Vector2(220, 44)
	retry_btn.pressed.connect(_on_restart_pressed)
	vbox.add_child(retry_btn)


func _wire_pedal_button(btn: Button, is_gas: bool) -> void:
	btn.mouse_filter = Control.MOUSE_FILTER_STOP
	btn.button_down.connect(func() -> void:
		var map := _gas_pointers if is_gas else _brake_pointers
		map[-2] = true
		_sync_pedal_states()
	)
	btn.button_up.connect(func() -> void:
		var map := _gas_pointers if is_gas else _brake_pointers
		map.erase(-2)
		map.erase(-1)
		_sync_pedal_states()
	)
	btn.gui_input.connect(func(event: InputEvent) -> void:
		var map := _gas_pointers if is_gas else _brake_pointers
		if event is InputEventMouseButton:
			var mb := event as InputEventMouseButton
			if mb.button_index == MOUSE_BUTTON_LEFT:
				if mb.pressed:
					map[-1] = true
				else:
					map.erase(-1)
					map.erase(-2)
				_sync_pedal_states()
		elif event is InputEventScreenTouch:
			var st := event as InputEventScreenTouch
			if st.pressed:
				map[st.index] = true
			else:
				map.erase(st.index)
			_sync_pedal_states()
	)


func _sync_pedal_states() -> void:
	var gas_active := not _gas_pointers.is_empty()
	var brake_active := not _brake_pointers.is_empty()
	if _vehicle != null:
		if _vehicle.has_method("set_touch_gas"):
			_vehicle.set_touch_gas(gas_active)
		if _vehicle.has_method("set_touch_brake"):
			_vehicle.set_touch_brake(brake_active)
	if _gas_btn != null:
		_gas_btn.modulate = Color(0.84, 1.0, 0.88, 1.0) if gas_active else Color.WHITE
	if _brake_btn != null:
		_brake_btn.modulate = Color(1.0, 0.82, 0.82, 1.0) if brake_active else Color.WHITE


func _clear_pedals() -> void:
	_gas_pointers.clear()
	_brake_pointers.clear()
	_sync_pedal_states()


func _style_label_shadow(lbl: Label) -> void:
	lbl.add_theme_color_override("font_shadow_color", Color(0.0, 0.0, 0.0, 0.65))
	lbl.add_theme_constant_override("shadow_offset_x", 1)
	lbl.add_theme_constant_override("shadow_offset_y", 1)


func _make_pill_button(text: String, bg: Color) -> Button:
	var btn := Button.new()
	btn.text = text
	btn.focus_mode = Control.FOCUS_NONE
	btn.add_theme_font_size_override("font_size", 15)
	btn.add_theme_color_override("font_color", Color.WHITE)
	var st := StyleBoxFlat.new()
	st.bg_color = bg
	st.border_color = Color(1.0, 1.0, 1.0, 0.18)
	st.set_border_width_all(1)
	st.set_corner_radius_all(10)
	st.content_margin_left = 12
	st.content_margin_right = 12
	st.content_margin_top = 8
	st.content_margin_bottom = 8
	btn.add_theme_stylebox_override("normal", st)
	var hover := st.duplicate() as StyleBoxFlat
	hover.bg_color = bg.lightened(0.12)
	btn.add_theme_stylebox_override("hover", hover)
	var pressed := st.duplicate() as StyleBoxFlat
	pressed.bg_color = bg.darkened(0.18)
	btn.add_theme_stylebox_override("pressed", pressed)
	return btn


func _make_pedal_button(text: String, bg: Color, border: Color) -> Button:
	var btn := _make_pill_button(text, bg)
	btn.add_theme_font_size_override("font_size", 19)
	btn.action_mode = BaseButton.ACTION_MODE_BUTTON_PRESS
	for state_name in ["normal", "hover", "pressed"]:
		var st := btn.get_theme_stylebox(state_name).duplicate() as StyleBoxFlat
		st.border_color = border
		st.set_border_width_all(2)
		st.set_corner_radius_all(14)
		btn.add_theme_stylebox_override(state_name, st)
	return btn


func _draw_speed_gauge() -> void:
	var center := Vector2(_gauge_control.size.x * 0.5, _gauge_control.size.y * 0.56)
	var radius := 52.0

	# Frosted dark dial background
	_gauge_control.draw_circle(center, radius, Color(0.05, 0.08, 0.14, 0.78))
	_gauge_control.draw_arc(center, radius, deg_to_rad(140.0), deg_to_rad(400.0), 32, Color(0.32, 0.38, 0.48, 0.85), 5.0, true)

	# Active RPM arc
	var sweep := lerpf(140.0, 400.0, clampf(_rpm_norm, 0.0, 1.0))
	var arc_col := Color(0.22, 0.88, 0.45) if _rpm_norm < 0.78 else Color(0.96, 0.26, 0.20)
	_gauge_control.draw_arc(center, radius, deg_to_rad(140.0), deg_to_rad(sweep), 28, arc_col, 6.0, true)

	# Needle
	var needle_ang := deg_to_rad(sweep)
	var tip := center + Vector2(cos(needle_ang), sin(needle_ang)) * (radius - 10.0)
	_gauge_control.draw_line(center, tip, Color(1.0, 0.92, 0.35), 3.0, true)
	_gauge_control.draw_circle(center, 5.0, Color.WHITE)

	# Digital km/h readout
	var font := ThemeDB.fallback_font
	var spd_txt := "%d" % _speed_kmh
	var sz := font.get_string_size(spd_txt, HORIZONTAL_ALIGNMENT_CENTER, -1, 22)
	_gauge_control.draw_string(font, center + Vector2(-sz.x * 0.5, 24.0), spd_txt, HORIZONTAL_ALIGNMENT_LEFT, -1, 22, Color.WHITE)
	var unit_txt := "KM/SAAT"
	var usz := font.get_string_size(unit_txt, HORIZONTAL_ALIGNMENT_CENTER, -1, 10)
	_gauge_control.draw_string(font, center + Vector2(-usz.x * 0.5, 38.0), unit_txt, HORIZONTAL_ALIGNMENT_LEFT, -1, 10, Color(0.78, 0.85, 0.92))


func _on_telemetry_updated(distance_m: int, speed_kmh: int, rpm_norm: float, fuel_pct: float, coins: int) -> void:
	_speed_kmh = speed_kmh
	_rpm_norm = rpm_norm
	_dist_lbl.text = "%d m" % distance_m
	_coins_lbl.text = "🪙 %d" % coins
	_fuel_bar.value = fuel_pct

	var fill_style := _fuel_bar.get_theme_stylebox("fill") as StyleBoxFlat
	if fill_style != null:
		if fuel_pct < 25.0:
			fill_style.bg_color = Color(0.95, 0.22, 0.18, 1.0)
		elif fuel_pct < 50.0:
			fill_style.bg_color = Color(0.96, 0.72, 0.16, 1.0)
		else:
			fill_style.bg_color = Color(0.18, 0.84, 0.42, 1.0)


func _on_pickup_feedback(text: String, color: Color) -> void:
	_toast_lbl.text = text
	_toast_lbl.add_theme_color_override("font_color", color)
	_toast_lbl.modulate.a = 1.0
	_toast_lbl.visible = true
	_toast_timer = 1.1


func _on_run_ended(reason: String, distance_m: int, coins: int) -> void:
	_clear_pedals()
	_overlay_title.text = reason
	_overlay_stats.text = "Məsafə: %d m   •   Qəpik: +%d" % [distance_m, coins]
	_resume_btn.visible = false
	_overlay_bg.visible = true


func _toggle_pause() -> void:
	var paused := not get_tree().paused
	get_tree().paused = paused
	if paused:
		_clear_pedals()
		_overlay_title.text = "FASİLƏ"
		_overlay_stats.text = "Yoxuş: Qafqaz Rallisi"
		_resume_btn.visible = true
		_overlay_bg.visible = true
	else:
		_overlay_bg.visible = false


func _on_restart_pressed() -> void:
	_clear_pedals()
	_overlay_bg.visible = false
	get_tree().paused = false
	if _terrain != null and _terrain.has_method("reset_terrain"):
		_terrain.reset_terrain()
	if _vehicle != null and _vehicle.has_method("reset_vehicle"):
		_vehicle.reset_vehicle()
