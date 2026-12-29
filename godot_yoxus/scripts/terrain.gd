extends Node2D

## Procedural endless Baku coastal road terrain generator for Yoxus (Godot 4.2+).
## Generates chunked StaticBody2D + CollisionPolygon2D + layered soil Polygon2D
## + dark asphalt Line2D curb + dashed lane markings + collectible coins & fuel cans.

@export var chunk_width: float = 1200.0
@export var segment_step: float = 24.0
@export var ground_depth: float = 950.0
@export var pixels_per_meter: float = 90.0
@export var keep_ahead_chunks: int = 3
@export var keep_behind_chunks: int = 2

var _chunks: Dictionary = {} # chunk_index (int) -> Node2D
var _target_node: Node2D = null
var _last_center_chunk: int = -999999
var _next_fuel_x: float = 10800.0 # ~120m
var _next_coin_arc_x: float = 1400.0
var _spawned_pickup_chunks: Dictionary = {}


func _ready() -> void:
	_find_vehicle_reference()
	reset_terrain()


func _find_vehicle_reference() -> void:
	var parent := get_parent()
	if parent and parent.has_node("Vehicle"):
		_target_node = parent.get_node("Vehicle") as Node2D


func reset_terrain() -> void:
	for idx in _chunks.keys():
		var node: Node = _chunks[idx]
		if is_instance_valid(node):
			node.queue_free()
	_chunks.clear()
	_spawned_pickup_chunks.clear()
	_last_center_chunk = -999999
	_next_fuel_x = 115.0 * pixels_per_meter
	_next_coin_arc_x = 18.0 * pixels_per_meter
	_update_chunks_around(0.0)


func _process(_delta: float) -> void:
	if _target_node == null:
		_find_vehicle_reference()
	var focus_x := 0.0
	if _target_node != null and _target_node.has_method("get_chassis_global_position"):
		focus_x = _target_node.get_chassis_global_position().x
	elif _target_node != null:
		focus_x = _target_node.global_position.x
	_update_chunks_around(focus_x)


## Deterministic smooth endless Baku hill heightfield (Y grows downward in Godot 2D).
func get_height_at(world_x: float) -> float:
	# Flat warm-up apron before 0m and gentle start for first ~65m
	if world_x <= 0.0:
		return 0.0
	var meters := world_x / pixels_per_meter
	var intro_ramp := clampf(meters / 42.0, 0.0, 1.0)
	var smooth_intro := intro_ramp * intro_ramp * (3.0 - 2.0 * intro_ramp)

	# Progressive hill amplitude as player climbs further along the coast
	var difficulty := 1.0 + clampf((meters - 80.0) / 520.0, 0.0, 1.45)

	var h := 0.0
	h += sin(world_x * 0.0022) * 86.0 * difficulty
	h += sin(world_x * 0.0053 + 0.9) * 44.0 * difficulty
	h += cos(world_x * 0.0108 - 0.4) * 20.0 * clampf(difficulty, 1.0, 1.65)
	h += sin(world_x * 0.00085) * 115.0 * clampf(meters / 220.0, 0.0, 1.3)
	return h * smooth_intro


func get_slope_angle_at(world_x: float) -> float:
	var dx := 12.0
	var y1 := get_height_at(world_x - dx)
	var y2 := get_height_at(world_x + dx)
	return atan2(y2 - y1, dx * 2.0)


func _update_chunks_around(focus_x: float) -> void:
	var center_chunk := int(floor(focus_x / chunk_width))
	if center_chunk == _last_center_chunk and not _chunks.is_empty():
		return
	_last_center_chunk = center_chunk

	var min_c := center_chunk - keep_behind_chunks
	var max_c := center_chunk + keep_ahead_chunks

	# Remove far chunks
	var to_remove: Array = []
	for idx in _chunks.keys():
		if idx < min_c or idx > max_c:
			to_remove.append(idx)
	for idx in to_remove:
		var node: Node = _chunks[idx]
		if is_instance_valid(node):
			node.queue_free()
		_chunks.erase(idx)

	# Build missing chunks
	for c in range(min_c, max_c + 1):
		if not _chunks.has(c):
			var chunk_node := _build_chunk(c)
			add_child(chunk_node)
			_chunks[c] = chunk_node


func _build_chunk(chunk_idx: int) -> Node2D:
	var chunk := Node2D.new()
	chunk.name = "Chunk_%d" % chunk_idx

	var start_x := float(chunk_idx) * chunk_width
	var steps := int(round(chunk_width / segment_step))

	var surface_pts := PackedVector2Array()
	var curb_pts := PackedVector2Array()
	var dash_pts := PackedVector2Array()
	var sub_soil_pts := PackedVector2Array()

	var max_y := -1e9
	for i in range(steps + 1):
		var x := start_x + float(i) * segment_step
		var y := get_height_at(x)
		surface_pts.append(Vector2(x, y))
		curb_pts.append(Vector2(x, y + 6.0))
		dash_pts.append(Vector2(x, y + 7.5))
		sub_soil_pts.append(Vector2(x, y + 26.0))
		if y > max_y:
			max_y = y

	var bottom_y := max_y + ground_depth

	# 1. Physics StaticBody2D (Layer 1: Terrain)
	var body := StaticBody2D.new()
	body.collision_layer = 1
	body.collision_mask = 0
	var phys_mat := PhysicsMaterial.new()
	phys_mat.friction = 1.05
	phys_mat.bounce = 0.02
	body.physics_material_override = phys_mat

	var col_poly := CollisionPolygon2D.new()
	var phys_pts := PackedVector2Array(surface_pts)
	phys_pts.append(Vector2(start_x + chunk_width, bottom_y))
	phys_pts.append(Vector2(start_x, bottom_y))
	col_poly.polygon = phys_pts
	body.add_child(col_poly)
	chunk.add_child(body)

	# 2. Deep Baku limestone/earth strata Polygon2D
	var deep_soil := Polygon2D.new()
	deep_soil.polygon = phys_pts
	deep_soil.color = Color(0.37, 0.25, 0.16, 1.0)
	chunk.add_child(deep_soil)

	# 3. Warm sandy topsoil band
	var top_soil := Polygon2D.new()
	var top_pts := PackedVector2Array(sub_soil_pts)
	top_pts.append(Vector2(start_x + chunk_width, bottom_y))
	top_pts.append(Vector2(start_x, bottom_y))
	top_soil.polygon = top_pts
	top_soil.color = Color(0.46, 0.33, 0.21, 1.0)
	chunk.add_child(top_soil)

	# 4. Concrete curb under asphalt
	var curb_line := Line2D.new()
	curb_line.points = curb_pts
	curb_line.width = 22.0
	curb_line.default_color = Color(0.58, 0.56, 0.52, 1.0)
	curb_line.joint_mode = Line2D.LINE_JOINT_ROUND
	chunk.add_child(curb_line)

	# 5. Dark Baku coastal asphalt road cap
	var road_line := Line2D.new()
	road_line.points = surface_pts
	road_line.width = 16.0
	road_line.default_color = Color(0.17, 0.19, 0.22, 1.0)
	road_line.joint_mode = Line2D.LINE_JOINT_ROUND
	chunk.add_child(road_line)

	# 6. Subtle dashed warm-gold center road dashes
	for i in range(0, steps - 1, 3):
		var dash := Line2D.new()
		dash.points = PackedVector2Array([dash_pts[i], dash_pts[i + 1]])
		dash.width = 3.0
		dash.default_color = Color(0.96, 0.85, 0.42, 0.85)
		chunk.add_child(dash)

	# 7. Distance marker posts every 100m
	var first_marker := int(ceil(start_x / (100.0 * pixels_per_meter)))
	var last_marker := int(floor((start_x + chunk_width) / (100.0 * pixels_per_meter)))
	for m_idx in range(maxi(1, first_marker), last_marker + 1):
		var mx := float(m_idx) * 100.0 * pixels_per_meter
		if mx >= start_x and mx < start_x + chunk_width:
			chunk.add_child(_create_distance_sign(mx, m_idx * 100))

	# 8. Collectible Coins & Fuel Canisters (only once per chunk index)
	if chunk_idx >= 0 and not _spawned_pickup_chunks.has(chunk_idx):
		_spawned_pickup_chunks[chunk_idx] = true
		_spawn_pickups_in_chunk(chunk, start_x, start_x + chunk_width)

	return chunk


func _create_distance_sign(world_x: float, meters: int) -> Node2D:
	var y := get_height_at(world_x)
	var holder := Node2D.new()
	holder.position = Vector2(world_x, y)
	holder.z_index = -1

	var post := ColorRect.new()
	post.position = Vector2(-3, -58)
	post.size = Vector2(6, 58)
	post.color = Color(0.32, 0.35, 0.40, 1.0)
	holder.add_child(post)

	var board := ColorRect.new()
	board.position = Vector2(-34, -84)
	board.size = Vector2(68, 28)
	board.color = Color(0.08, 0.38, 0.65, 0.95)
	holder.add_child(board)

	var lbl := Label.new()
	lbl.text = "%dm" % meters
	lbl.position = Vector2(-34, -82)
	lbl.size = Vector2(68, 24)
	lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	lbl.add_theme_color_override("font_color", Color.WHITE)
	lbl.add_theme_font_size_override("font_size", 14)
	holder.add_child(lbl)
	return holder


func _spawn_pickups_in_chunk(chunk: Node2D, start_x: float, end_x: float) -> void:
	# Spawn fuel canisters every ~115-135m
	while _next_fuel_x < end_x:
		if _next_fuel_x >= start_x:
			chunk.add_child(_create_fuel_pickup(_next_fuel_x))
		_next_fuel_x += 125.0 * pixels_per_meter

	# Spawn coin arcs following hill contours
	while _next_coin_arc_x < end_x:
		if _next_coin_arc_x >= start_x:
			var arc_count := 5
			var spacing := 54.0
			var meters := _next_coin_arc_x / pixels_per_meter
			var value := 5 if meters < 200.0 else (25 if meters < 500.0 else 50)
			for i in range(arc_count):
				var cx := _next_coin_arc_x + float(i) * spacing
				var arc_lift := sin(float(i) / float(arc_count - 1) * PI) * 28.0
				var cy := get_height_at(cx) - 42.0 - arc_lift
				chunk.add_child(_create_coin_pickup(cx, cy, value))
		_next_coin_arc_x += 46.0 * pixels_per_meter


func _create_coin_pickup(x: float, y: float, value: int) -> Area2D:
	var area := Area2D.new()
	area.position = Vector2(x, y)
	area.collision_layer = 8 # Layer 4 (Pickups)
	area.collision_mask = 6  # Layers 2 (Chassis) + 3 (Wheels)
	area.monitoring = true
	area.monitorable = false

	var shape := CollisionShape2D.new()
	var circle := CircleShape2D.new()
	circle.radius = 20.0
	shape.shape = circle
	area.add_child(shape)

	# Stylized golden coin badge
	var visual := Node2D.new()
	var outer := Polygon2D.new()
	outer.polygon = _make_circle_poly(16.0, 16)
	outer.color = Color(0.98, 0.78, 0.14, 1.0)
	visual.add_child(outer)

	var inner := Polygon2D.new()
	inner.polygon = _make_circle_poly(11.5, 16)
	inner.color = Color(1.0, 0.90, 0.36, 1.0)
	visual.add_child(inner)

	var lbl := Label.new()
	lbl.text = str(value)
	lbl.position = Vector2(-14, -10)
	lbl.size = Vector2(28, 20)
	lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	lbl.add_theme_color_override("font_color", Color(0.45, 0.24, 0.02, 1.0))
	lbl.add_theme_font_size_override("font_size", 11)
	visual.add_child(lbl)
	area.add_child(visual)

	area.body_entered.connect(func(body: Node) -> void:
		if not is_instance_valid(area) or area.is_queued_for_deletion():
			return
		var veh := _find_vehicle_from_body(body)
		if veh != null and veh.has_method("collect_coin"):
			veh.collect_coin(value)
			area.queue_free()
	)
	return area


func _create_fuel_pickup(world_x: float) -> Area2D:
	var y := get_height_at(world_x) - 36.0
	var area := Area2D.new()
	area.position = Vector2(world_x, y)
	area.collision_layer = 8
	area.collision_mask = 6
	area.monitoring = true
	area.monitorable = false

	var shape := CollisionShape2D.new()
	var rect := RectangleShape2D.new()
	rect.size = Vector2(36.0, 44.0)
	shape.shape = rect
	area.add_child(shape)

	# Stylized red Jerrycan visual
	var can := ColorRect.new()
	can.position = Vector2(-16, -20)
	can.size = Vector2(32, 40)
	can.color = Color(0.88, 0.14, 0.14, 1.0)
	area.add_child(can)

	var cap := ColorRect.new()
	cap.position = Vector2(4, -26)
	cap.size = Vector2(8, 7)
	cap.color = Color(0.95, 0.80, 0.12, 1.0)
	area.add_child(cap)

	var lbl := Label.new()
	lbl.text = "F"
	lbl.position = Vector2(-16, -16)
	lbl.size = Vector2(32, 32)
	lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	lbl.add_theme_color_override("font_color", Color.WHITE)
	lbl.add_theme_font_size_override("font_size", 18)
	area.add_child(lbl)

	area.body_entered.connect(func(body: Node) -> void:
		if not is_instance_valid(area) or area.is_queued_for_deletion():
			return
		var veh := _find_vehicle_from_body(body)
		if veh != null and veh.has_method("collect_fuel"):
			veh.collect_fuel()
			area.queue_free()
	)
	return area


func _find_vehicle_from_body(body: Node) -> Node:
	if body == null:
		return null
	if body.has_method("collect_coin"):
		return body
	var p := body.get_parent()
	if p != null and p.has_method("collect_coin"):
		return p
	return null


func _make_circle_poly(radius: float, segments: int) -> PackedVector2Array:
	var pts := PackedVector2Array()
	for i in range(segments):
		var a := TAU * float(i) / float(segments)
		pts.append(Vector2(cos(a) * radius, sin(a) * radius))
	return pts
