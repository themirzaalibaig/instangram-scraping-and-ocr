from app.services.profile_scroll import should_stop_scrolling


def test_stops_at_expected_count() -> None:
    reason = should_stop_scrolling(
        found_count=38,
        expected_count=38,
        idle_streak=0,
        iteration=5,
        max_iterations=25,
        max_idle=3,
    )
    assert reason == "reached_expected_count"


def test_stops_on_idle() -> None:
    reason = should_stop_scrolling(
        found_count=12,
        expected_count=38,
        idle_streak=3,
        iteration=5,
        max_iterations=25,
        max_idle=3,
    )
    assert reason == "idle_limit"


def test_continues_when_growing() -> None:
    reason = should_stop_scrolling(
        found_count=20,
        expected_count=38,
        idle_streak=0,
        iteration=5,
        max_iterations=25,
        max_idle=3,
    )
    assert reason is None


def test_stops_at_max_iterations() -> None:
    reason = should_stop_scrolling(
        found_count=30,
        expected_count=0,
        idle_streak=0,
        iteration=25,
        max_iterations=25,
        max_idle=3,
    )
    assert reason == "max_iterations"
