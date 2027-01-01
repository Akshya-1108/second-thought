import { memo, useId } from "react";

// Dotted contour lines are paths, rather than thousands of individual DOM nodes.
function height(x: number, depth: number) {
  const peak = (center: number, width: number) =>
    Math.exp(-(((x - center) / width) ** 2));
  return (
    117 +
    depth * 49 -
    94 * peak(406 + depth * 98, 93) -
    48 * peak(146 + depth * 123, 73) +
    19 * Math.sin(x / 48 + depth * 4.8) +
    10 * Math.sin(x / 95 - depth * 4.2)
  );
}

const contours = Array.from({ length: 37 }, (_, row) => {
  const depth = row / 36;
  const points = Array.from({ length: 111 }, (_, i) => {
    const x = i * 6;
    return x + "," + height(x, depth).toFixed(2);
  });
  return points.join(" ");
});

export const Terrain = memo(function Terrain() {
  const id = useId();
  return (
    <svg
      className="terrain"
      viewBox="0 0 660 210"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id}>
          <stop stopColor="#aaa" stopOpacity="0" />
          <stop offset=".22" stopColor="#ccc" stopOpacity=".6" />
          <stop offset=".48" stopColor="#dcdcdc" stopOpacity=".94" />
          <stop offset=".73" stopColor="#fbde74" />
          <stop offset="1" stopColor="#bba252" stopOpacity=".15" />
        </linearGradient>
      </defs>
      <g strokeLinecap="round" strokeDasharray=".1 5.2" strokeWidth="1.55">
        {contours.map((points, index) => (
          <polyline
            key={index}
            points={points}
            stroke={"url(#" + id + ")"}
            opacity={0.22 + 0.7 * Math.sin((Math.PI * (index + 1)) / 39)}
          />
        ))}
      </g>
      {[
        [192, 0.4],
        [326, 0.76],
        [444, 0.36],
        [551, 0.68],
      ].map(([x, d]) => (
        <g key={x} transform={"translate(" + x + " " + height(x, d) + ")"}>
          <path d="M0 -35V-8 M0 8V32" stroke="#83764a" strokeDasharray="2 4" />
          <rect
            x="-5.5"
            y="-5.5"
            width="11"
            height="11"
            stroke="#a4964b"
            fill="#121108"
          />
          <rect x="-2" y="-2" width="4" height="4" fill="#f0cd49" />
        </g>
      ))}
    </svg>
  );
});

export function Signal() {
  return (
    <svg className="signal" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="24" r="21" stroke="#303030" strokeWidth="3" />
      <circle
        cx="24"
        cy="24"
        r="21"
        stroke="currentColor"
        strokeWidth="3"
        strokeDasharray="54 90"
      />
    </svg>
  );
}
