def should_stop_scrolling(
    found_count: int,
    expected_count: int,
    idle_streak: int,
    iteration: int,
    max_iterations: int,
    max_idle: int,
) -> str | None:
    """Return a stop reason string, or None to keep scrolling."""
    if expected_count > 0 and found_count >= expected_count:
        return "reached_expected_count"

    if idle_streak >= max_idle:
        return "idle_limit"

    if iteration >= max_iterations:
        return "max_iterations"

    return None
