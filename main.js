(function () {
	var stage = document.getElementById("stage");
	var course = document.getElementById("course");
	var ball = document.getElementById("ball");
	var hole = document.getElementById("hole");
	var flag = document.getElementById("flag");
	var heading = document.getElementById("hd3");
	var again = document.getElementById("again");

	var SIZE = 50;   // ball and hole, in course units
	var STEP = 5;    // one key press
	var CATCH = 14;  // how close the two centres must be for the ball to drop

	// The course is 1100 x 500. On tall screens it is turned on its side (500 x 1100).
	// Positions are stored for the wide layout and swapped for the tall one.
	var tall = false;
	var holeAt = { x: 800, y: 400 };
	var pos = { x: 0, y: 0 };
	var won = false;

	function size() { return tall ? { w: 500, h: 1100 } : { w: 1100, h: 500 }; }
	function onScreen(p) { return tall ? { x: p.y, y: p.x } : { x: p.x, y: p.y }; }

	function place(el, p) {
		var s = size();
		el.style.left = (p.x / s.w * 100) + "%";
		el.style.top = (p.y / s.h * 100) + "%";
		el.style.width = (SIZE / s.w * 100) + "%";
		el.style.height = (SIZE / s.h * 100) + "%";
	}

	function draw() {
		var h = onScreen(holeAt);
		place(hole, h);
		place(ball, onScreen(pos));
		flag.style.left = ((h.x + SIZE / 2) / size().w * 100) + "%";
		flag.style.bottom = ((1 - (h.y + SIZE / 2) / size().h) * 100) + "%";
	}

	function fit() {
		var box = stage.getBoundingClientRect();
		if (!box.width || !box.height) return;
		tall = box.height > box.width;
		var s = size();
		var scale = Math.min(box.width / s.w, box.height / s.h);
		course.style.width = Math.floor(s.w * scale) + "px";
		course.style.height = Math.floor(s.h * scale) + "px";
		course.dataset.tall = tall;
		draw();
	}

	function clamp(v, max) { return Math.max(0, Math.min(max, v)); }

	// Moves by screen-direction amounts in course units.
	function move(dx, dy) {
		if (won) return;
		var s = size();
		var from = onScreen(pos);
		var to = { x: clamp(from.x + dx, s.w - SIZE), y: clamp(from.y + dy, s.h - SIZE) };
		var h = onScreen(holeAt);

		// Test the whole path, so a quick swipe cannot jump over the hole.
		var vx = to.x - from.x, vy = to.y - from.y;
		var len = vx * vx + vy * vy;
		var t = len ? Math.max(0, Math.min(1, ((h.x - from.x) * vx + (h.y - from.y) * vy) / len)) : 0;
		var sunk = Math.hypot(from.x + vx * t - h.x, from.y + vy * t - h.y) <= CATCH;

		if (sunk) to = h;
		pos = tall ? { x: to.y, y: to.x } : to;
		draw();
		if (sunk) win();
	}

	function win() {
		won = true;
		stopHold();
		document.body.classList.add("won");
		heading.textContent = "You have Hit the Goal!!!";
		again.textContent = "Play again";
	}

	function reset() {
		stopHold();
		won = false;
		pos = { x: 0, y: 0 };
		document.body.classList.remove("won");
		heading.textContent = "Hit the Goal";
		again.textContent = "Start over";
		draw();
	}

	var moves = {
		up: [0, -STEP], down: [0, STEP], left: [-STEP, 0], right: [STEP, 0]
	};
	var keys = {
		ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
		w: "up", s: "down", a: "left", d: "right", W: "up", S: "down", A: "left", D: "right"
	};

	function step(dir, times) { move(moves[dir][0] * (times || 1), moves[dir][1] * (times || 1)); }

	window.addEventListener("keydown", function (e) {
		var dir = keys[e.key];
		if (!dir || e.altKey || e.ctrlKey || e.metaKey) return;
		e.preventDefault();
		step(dir, e.shiftKey ? 5 : 1);
	});

	// On-screen buttons: one step per tap, keeps rolling while held.
	var delay = 0, repeat = 0;
	function stopHold() {
		clearTimeout(delay);
		clearInterval(repeat);
	}

	document.querySelectorAll(".pad button").forEach(function (button) {
		var dir = button.dataset.dir;
		button.addEventListener("pointerdown", function (e) {
			if (e.button !== 0) return;
			e.preventDefault();
			stopHold();
			button.setPointerCapture(e.pointerId);
			step(dir, 2);
			if (won) return;
			delay = setTimeout(function () {
				repeat = setInterval(function () { step(dir, 2); }, 30);
			}, 220);
		});
		["pointerup", "pointercancel", "lostpointercapture"].forEach(function (name) {
			button.addEventListener(name, stopHold);
		});
		// Keyboard and screen-reader activation (no pointer involved).
		button.addEventListener("click", function (e) { if (e.detail === 0) step(dir, 2); });
		button.addEventListener("contextmenu", function (e) { e.preventDefault(); });
	});
	window.addEventListener("blur", stopHold);

	// Drag anywhere on the grass: the ball follows the finger's movement.
	var drag = null;
	course.addEventListener("pointerdown", function (e) {
		if (e.button !== 0 || drag) return;
		e.preventDefault();
		drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
		course.setPointerCapture(e.pointerId);
	});
	course.addEventListener("pointermove", function (e) {
		if (!drag || e.pointerId !== drag.id) return;
		var unit = size().w / course.clientWidth;
		move((e.clientX - drag.x) * unit, (e.clientY - drag.y) * unit);
		drag.x = e.clientX;
		drag.y = e.clientY;
	});
	["pointerup", "pointercancel", "lostpointercapture"].forEach(function (name) {
		course.addEventListener(name, function (e) {
			if (drag && e.pointerId === drag.id) drag = null;
		});
	});

	again.addEventListener("click", reset);

	if (window.ResizeObserver) new ResizeObserver(fit).observe(stage);
	else window.addEventListener("resize", fit);
	fit();
})();
