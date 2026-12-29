extends Camera2D

## Smooth HCR2-style Camera2D with speed look-ahead and jump height zoom-out
## so the road surface always stays visible even on huge jumps.

@export var vehicle_path: NodePath
@export var terrain_path: NodePath

var _vehicle: Node2D = null
var _terrain: Node2D = null
var _current_zoom: float = 0.92


func _ready() -> void:
	make_current()
	position_smoothing_enabled = false
	if vehicle_path != NodePath(""):
		_vehicle = get_node_or_null(vehicle_path)
	if terrain_path != NodePath(""):
		_terrain = get_node_or_null(terrain_path)
	if _vehicle and _vehicle.has_method("get_chassis_global_position"):
		global_position = _vehicle.get_chassis_global_position() + Vector2(180.0, -40.0)


func _physics_process(delta: float) -> void:
	if _vehicle == null or not _vehicle.has_method("get_chassis_global_position"):
		return

	var car_pos: Vector2 = _vehicle.get_chassis_global_position()
	var car_vel: Vector2 = _vehicle.get_chassis_linear_velocity()
	var speed_px: float = absf(car_vel.x)

	var ground_y: float = car_pos.y + 80.0
	if _terrain and _terrain.has_method("get_height_at"):
		ground_y = _terrain.get_height_at(car_pos.x)

	var air_height: float = maxf(0.0, (ground_y - car_pos.y) - 95.0)
	var speed_t: float = clampf((speed_px - 220.0) / 720.0, 0.0, 1.0)
	var jump_zoom_out: float = clampf(air_height / 650.0, 0.0, 0.30)
	var target_zoom: float = clampf(0.94 - speed_t * 0.16 - jump_zoom_out, 0.56, 0.96)
	_current_zoom = lerpf(_current_zoom, target_zoom, clampf(delta * 4.2, 0.0, 1.0))
	zoom = Vector2(_current_zoom, _current_zoom)

	var look_ahead_x: float = clampf(175.0 + car_vel.x * 0.24 + speed_t * 95.0, 140.0, 340.0)
	var target_x: float = car_pos.x + look_ahead_x

	# Blend vertical camera between car and road on high jumps so the road never drops below the screen
	var desired_y: float = car_pos.y - 35.0
	if air_height > 20.0:
		desired_y = lerpf(car_pos.y - 20.0, ground_y - 120.0, 0.42)

	var viewport_h: float = get_viewport_rect().size.y / maxf(0.25, _current_zoom)
	var min_y_to_keep_road_visible: float = ground_y - viewport_h * 0.38
	desired_y = maxf(desired_y, min_y_to_keep_road_visible)

	global_position = global_position.lerp(Vector2(target_x, desired_y), clampf(delta * 6.5, 0.0, 1.0))
