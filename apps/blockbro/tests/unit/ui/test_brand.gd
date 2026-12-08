extends GutTest
## The brand tokens load, and the UI Theme is built from them.


func test_tokens_load() -> void:
	assert_false(Brand.tokens().is_empty())
	assert_eq(Brand.colour("color.primary"), Color.html("#c8231b"))
	assert_eq(Brand.colour("no.such.token"), Brand.MISSING)
	assert_eq(Brand.number("border.thick"), 3)


func test_nine_keys_have_distinct_colours() -> void:
	var seen: Array[Color] = []
	for n: int in range(1, SimConst.MAX_KEY + 1):
		var key := Brand.key_colour(n)
		assert_ne(key, Brand.MISSING, "key %d" % n)
		assert_does_not_have(seen, key)
		seen.append(key)
		assert_ne(Brand.key_number_colour(n), Brand.MISSING)


func test_the_theme_styles_buttons_and_labels() -> void:
	var theme := Brand.theme()
	assert_eq(theme.default_font_size, Brand.number(Brand.BODY_SIZE))
	var normal := theme.get_stylebox("normal", "Button") as StyleBoxFlat
	assert_not_null(normal)
	assert_eq(normal.bg_color, Brand.colour("color.primary"))
	assert_eq(theme.get_color("font_color", "Label"), Brand.colour("color.foreground"))
	assert_true(theme.has_font_size("font_size", "HeadingLabel"))
