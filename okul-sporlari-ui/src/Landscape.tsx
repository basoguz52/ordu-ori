// Aynı tepe çizgisi boyunca farklı boylarda ağaçlar.
function Pines({
  points,
  color,
  size,
}: {
  points: number[][];
  color: string;
  size: number;
}) {
  return (
    <g fill={color}>
      {points.slice(1).map(([x, y], i) => {
        const [a, b] = points[i];
        const n = Math.ceil((x - a) / 6);
        return Array.from({ length: n }, (_, j) => {
          const height = size * (0.28 + 0.72 * Math.sin(73 * (x + j)) ** 2);
          return (
            <use
              key={j}
              href="#pine"
              transform={`translate(${a + ((x - a) * j) / n} ${b + ((y - b) * j) / n + 5}) scale(${height / 100})`}
            />
          );
        });
      })}
      <polygon
        points={[...points, [900, 450], [0, 450]]
          .map((p) => p.join(","))
          .join(" ")}
      />
    </g>
  );
}
export function Landscape() {
  return (
    <svg
      aria-hidden="true"
      className="land"
      viewBox="0 0 900 450"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#c6e5db" />
          <stop offset=".62" stopColor="#fff2cf" />
        </linearGradient>
        <linearGradient id="meadow" x2=".3" y2="1">
          <stop stopColor="#c3da83" />
          <stop offset="1" stopColor="#77a965" />
        </linearGradient>
        <path
          id="pine"
          d="M-2 0V-15L-22 -12L-10 -26L-20 -24L-8 -43L-16 -40L-6 -60L-11 -58L-4 -77L-7 -75L0 -100L7 -75L4 -77L11 -58L6 -60L16 -40L8 -43L20 -24L10 -26L22 -12L2 -15V0Z"
        />
        <linearGradient id="mist">
          <stop stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path fill="url(#sky)" d="M0 0H900V450H0Z" />
      <circle cx="501" cy="135" r="75" fill="#ffda85" />
      <g fill="#fffdf2" opacity=".74">
        <path d="M228 105q48-5 64-10q25-22 60 0q37-2 66 10Z" />
        <path d="M527 82q41-4 67-13q22-15 50 0q34 0 78 13Z" />
      </g>
      <g stroke="#477b71" strokeWidth="2.2" strokeLinecap="round" fill="none">
        <path d="M372 74q7 0 12 6q4-9 14-10M403 57q6 0 9 4q4-6 11-6M415 88q4 0 7 4q3-5 9-6" />
      </g>
      <path
        fill="#abcdb7"
        d="M0 190L159 139L186 148L265 126L348 167L414 132L494 169L602 119L654 144L750 87L900 110V450H0Z"
      />
      <path
        fill="#79b2a0"
        d="M0 212L158 190L242 163L301 172L437 218L565 164L601 167L737 121L797 132L900 100V450H0Z"
      />
      <path
        fill="#569988"
        d="M0 254L148 198L241 219L298 214L468 249L653 181L702 187L900 104V450H0Z"
      />
      <Pines
        points={[
          [0, 267],
          [164, 217],
          [286, 268],
          [460, 290],
          [610, 245],
          [753, 224],
          [900, 174],
        ]}
        size={36}
        color="#387f70"
      />
      <Pines
        points={[
          [0, 323],
          [185, 295],
          [250, 273],
          [406, 317],
          [520, 308],
          [721, 266],
          [900, 203],
        ]}
        size={60}
        color="#236859"
      />
      <path fill="url(#meadow)" d="M0 362Q184 293 396 310T900 282V450H0Z" />
      <path fill="#55955f" d="M0 420Q217 345 402 373T900 302V450H0Z" />
      <path
        fill="#f6de9e"
        d="M225 450C235 385 495 372 495 348S353 332 423 311C386 329 528 319 527 348S363 395 373 450Z"
      />
      <path fill="#397e55" d="M378 450Q573 367 900 342V450Z" />
      <Pines
        points={[
          [0, 440],
          [140, 398],
          [185, 395],
          [210, 416],
          [242, 446],
          [426, 476],
          [655, 424],
          [740, 378],
          [900, 321],
        ]}
        size={82}
        color="#145340"
      />
      <g fill="#0c4438">
        <use href="#pine" transform="translate(776 387) scale(2.8)" />
        <use href="#pine" transform="translate(842 350) scale(3.3)" />
        <use href="#pine" transform="translate(719 396) scale(1.55)" />
        <use href="#pine" transform="translate(895 353) scale(2.6)" />
      </g>
      <g transform="translate(622 201) rotate(5)">
        <path stroke="#253e36" strokeWidth="8" d="M0 -35V223" />
        <path fill="#fc8834" d="M-73 10L23 -5L78 10V114L23 101L-73 117Z" />
        <path fill="white" d="M-73 10L23 -5V101ZM23 101L78 10V114Z" />
        <path fill="#632d18" opacity=".17" d="M23 -5L78 10V114L23 101Z" />
        <path
          stroke="#394746"
          strokeWidth="2"
          fill="none"
          d="M-73 10L0 -34L78 10"
        />
        <rect x="-19" y="-49" width="38" height="20" rx="4" fill="#183e33" />
        <rect x="-13" y="-52" width="26" height="6" rx="2" fill="#ff7032" />
      </g>
      <path
        fill="#0c493b"
        d="M414 450Q511 420 602 417l-4-14 10 10 2-19 7 19 12-11-3 11Q813 343 900 359V450Z"
      />
      <path fill="url(#mist)" opacity=".2" d="M0 0H540V450H0Z" />
    </svg>
  );
}
