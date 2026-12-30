import React from "react";
export function Landscape() {
  return (
    <svg
      aria-hidden="true"
      className="landscape"
      viewBox="0 0 470 180"
      fill="none"
      preserveAspectRatio="xMaxYMax meet"
    >
      <defs>
        <linearGradient id="fade">
          <stop stopColor="white" stopOpacity="0" />
          <stop offset=".25" stopColor="white" />
        </linearGradient>
        <mask id="scene">
          <path fill="url(#fade)" d="M0 0h470v180H0z" />
        </mask>
        <pattern
          id="forest"
          width="7"
          height="7"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(24)"
        >
          <path stroke="#f6ffde" opacity=".15" d="M1 0v7" />
        </pattern>
      </defs>
      <g mask="url(#scene)">
        <circle cx="270" cy="72" r="44" fill="#ffce71" />
        <path
          d="M75 81h147c-11-7-24-9-36-8-8-20-33-16-40-6-21-6-47 2-71 14Zm264-40h126c-19-8-30-8-37-8-10-11-21-18-40-6-21-5-43 7-49 14Z"
          fill="#fff"
          opacity=".82"
        />
        <path
          d="M0 142 89 96l29 9 40-15 27 10 45-14 37 13 36-19 53 20 62-31 52 17v94H0"
          fill="#b6dac3"
        />
        <path
          d="M0 150c75-48 122-41 163-33s79 14 119-15c86-61 147-40 188-11v89H0"
          fill="#72b39b"
        />
        <path
          d="M0 179c96-79 175-84 254-56s163-24 216-29v86H0"
          fill="#368b74"
        />
        <path
          d="M385 88c-49 8-53 32-130 49-40 8-80 12-130 43h345V90c-30-8-59-10-85-2Z"
          fill="#206756"
        />
        <path
          d="M41 180c84-53 128-44 225-21s160-36 204-46v67Z"
          fill="#94c78a"
        />
        <path
          d="M41 180c84-53 128-44 225-21s160-36 204-46v67Z"
          fill="url(#forest)"
        />
        <path
          d="M177 180c28-29 125-20 133-38s-33-13 9-33l69-23c-64 22-96 33-69 42s34 21-10 31-64 11-77 21Z"
          fill="#fff3c7"
        />
        <g stroke="#174d45" strokeWidth="2" strokeLinecap="round">
          <path d="M379 87V33" />
          <path d="M175 45q8-3 13 4 6-10 14-10m9 18q6-3 10 1 3-6 9-6m-91 11q6-3 10 1 3-6 9-6" />
        </g>
        <path
          d="M380 34q10-6 19 0t21-1l-6 11 6 7q-10 6-21 0t-19 1Z"
          fill="#ed7247"
        />
        {[
          [426, 133, 54],
          [449, 138, 83],
          [408, 144, 35],
          [112, 161, 47],
          [94, 165, 35],
          [46, 172, 65],
          [357, 107, 25],
          [466, 116, 42],
        ].map(([x, y, h], i) => (
          <g
            key={i}
            transform={"translate(" + x + " " + y + ") scale(" + h / 60 + ")"}
          >
            <path d="M0-60-13-8h26Z" fill={i % 2 ? "#124b43" : "#186454"} />
            <path
              d="M0-44V0m0-29 4-4m-4 15-5-8"
              stroke="#143d36"
              strokeWidth="2.5"
            />
          </g>
        ))}
        <path d="M307 180q76-11 102-39t61-19v58Z" fill="#114c44" />
        <path
          d="M390 179q37-39 80-38m-111 36 43-19m14 20q25-22 54-24"
          stroke="#589981"
          opacity=".7"
        />
      </g>
    </svg>
  );
}
export function Cards() {
  return (
    <svg viewBox="0 0 220 143" className="cards" aria-hidden="true" fill="none">
      <ellipse cx="109" cy="131" rx="76" ry="6" fill="#cedcd3" opacity=".63" />
      <g transform="rotate(-17 87 76)">
        <rect
          x="47"
          y="22"
          width="78"
          height="103"
          rx="10"
          fill="#f9f7e8"
          stroke="#c3cdb9"
        />
        <rect x="52" y="27" width="68" height="93" rx="7" fill="#dde9c8" />
        <path
          d="M64 45h34m-34 7h23m-23 7h30"
          stroke="#91b198"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
      <g transform="rotate(12 125 73)">
        <rect
          x="86"
          y="16"
          width="81"
          height="109"
          rx="11"
          fill="#0e5147"
          stroke="#f6faf4"
          strokeWidth="2"
        />
        <rect
          x="92"
          y="22"
          width="69"
          height="97"
          rx="7"
          stroke="#87b6a0"
          strokeWidth="1"
        />
        {Array.from({ length: 32 }, (_, i) => (
          <path
            key={i}
            d={i % 2 ? "M126 48V43" : "M126 48V39"}
            stroke="#a4d6ae"
            transform={"rotate(" + 11.25 * i + " 126 70)"}
          />
        ))}
        <path
          d="M126 48q2 20 18 22-16 2-18 22-2-20-18-22 16-2 18-22"
          fill="#efcf70"
        />
        <path d="M101 30v8m-4-4h8m46 72v8m-4-4h8" stroke="#ecdb9b" />
      </g>
      <path
        d="M39 18q1 9 9 10-8 1-9 10-1-9-9-10 8-1 9-10m142 54q1 12 11 13-10 1-11 13-1-12-11-13 10-1 11-13"
        fill="#dfaa40"
      />
      <path
        d="M28 52h9m-5-5v10m155-13h8m-4-4v8"
        stroke="#43806e"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
