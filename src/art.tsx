export const covers = ['summit', 'orbit', 'bloom']
export function Cover({ kind }: { kind: string }) {
  return (
    <svg className="art" viewBox="0 0 440 184" preserveAspectRatio="xMidYMid slice" aria-hidden>
      {kind === 'summit' ? (
        <>
          <rect width="440" height="184" fill="#ffbd94" />
          <circle cx="285" cy="73" r="49" fill="#fff0c8" />
          <path
            fill="#ff9870"
            d="M0 60 62 80 105 48 148 84 172 76 225 110 312 96 356 77 368 81 440 33V184H0Z"
          />
          <path
            fill="#ec6949"
            d="M0 90 38 68 47 69 115 113 211 57 230 73 244 76 336 135 440 85V184H0Z"
          />
          <path fill="#ff9d76" d="m211 57-27 43 15-9-40 56 76 6-11-37 35 21z" />
          <path fill="#b13f38" d="M0 55 Q61 124 155 142T440 62V184H0Z" />
          <path fill="#632d35" d="M0 104Q139 121 188 153T440 110V184H0Z" />
          <path fill="#28222e" d="M0 136Q76 132 201 181Q347 160 440 123V184H0Z" />
          {Array.from({ length: 74 }, (_, i) => {
            const x = i * 6,
              t =
                x < 201
                  ? 134 + 45 * (x / 201) ** 2
                  : 182 - (x - 201) * 0.1 - 33 * ((x - 201) / 239) ** 2
            const h = 6 + Math.cos(i * 43.9) ** 8 * 18 + Math.abs(200 - x) / 14
            return (
              <path
                key={i}
                fill="#28222e"
                transform={'translate(' + x + ' ' + (t + 7) + ') scale(' + h / 30 + ')'}
                d="M0 -38 -4 -23 -2 -24 -6 -14 -3 -15 -9 0H8L3 -15 6 -14 2 -24 4 -23Z"
              />
            )
          })}
          <path
            d="M72 31q6 0 10 5 3-5 10-5M101 20q4 0 7 3 3-4 7-4M125 34q4 0 7 3 3-4 7-4"
            fill="none"
            stroke="#4b2e32"
            strokeWidth="2"
          />
        </>
      ) : kind === 'orbit' ? (
        <>
          <rect width="440" height="184" fill="#a7b4ff" />
          <g transform="rotate(-26 220 92)">
            {Array.from({ length: 19 }, (_, i) => (
              <ellipse
                key={i}
                cx={95 + 14 * i}
                cy={80 + 1 * i}
                rx={64}
                ry={128}
                fill={i === 18 ? '#242496' : 'none'}
                stroke={i % 2 ? '#2923ac' : '#4033f3'}
                strokeWidth="8"
              />
            ))}
            <ellipse cx="347" cy="98" rx="38" ry="90" fill="#c5ceff" />
          </g>
        </>
      ) : (
        <>
          <rect width="440" height="184" fill="#fbd06a" />
          <path
            d="M193 214Q179 75 2 95Q63 195 193 214M203 226Q269 87 440 146Q292 214 203 226"
            fill="#328469"
          />
          <g transform="translate(223 82) rotate(14)">
            {Array.from({ length: 10 }, (_, i) => (
              <ellipse
                key={i}
                rx="25"
                ry="58"
                cy="-59"
                fill="ivory"
                transform={'rotate(' + i * 36 + ')'}
              />
            ))}
            <circle r="44" fill="#27231c" />
            <path
              d="M-21 10Q0 39 21 10M-12 -17V-6M12 -17V-6"
              stroke="ivory"
              strokeWidth="5"
              strokeLinecap="round"
              fill="none"
            />
          </g>
          <path
            fill="#2c2823"
            d="M364 26Q361 56 338 58Q361 60 364 90Q367 61 390 58Q367 56 364 26M84 7Q83 28 65 30Q83 32 84 53Q85 32 103 30Q85 28 84 7"
          />
        </>
      )}
    </svg>
  )
}
const colors = [
  ['#dddaff', '#5042ad'],
  ['#ffd9c9', '#984128'],
  ['#c1e6fa', '#245477'],
  ['#ffd9e8', '#aa396b'],
  ['#cef0e4', '#21705d'],
]
export function Avatar({ name, size = 27 }: { name: string; size?: number }) {
  const index = ['Jamie Lee', 'Maya Chen', 'Alex Rivera', 'Sara Wilson', 'Leo Park'].indexOf(name)
  const [background, color] = colors[index < 0 ? name.length % 5 : index]
  return (
    <span
      title={name}
      className="avatar"
      style={{ width: size, height: size, fontSize: size * 0.37, background, color }}
    >
      {name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase()}
    </span>
  )
}
