import { motion } from 'framer-motion'
import { useId } from 'react'

function Face({ mood, seat, color }) {
  const talking = mood === 'talking'
  const wide = ['shocked', 'nervous', 'confused'].includes(mood)
  const happy = ['victorious', 'laughing'].includes(mood)
  const bad = ['defeated', 'nervous', 'angry'].includes(mood)
  const smug = mood === 'smug' || (seat % 2 && mood === 'idle')
  const focus = ['thinking', 'suspicious'].includes(mood)
  return (
    <g stroke={color} strokeWidth="5" fill={color} strokeLinecap="round">
      <g className="eyes">
        {[0, 1].map((i) => (
          <g key={i} transform={i ? 'translate(240 0) scale(-1 1)' : ''}>
            {mood === 'defeated' ? (
              <path d="M74 95l17 17m0-17l-17 17" />
            ) : happy ? (
              <path d="M69 107q13-26 26 0" fill="none" strokeWidth="8" />
            ) : (
              <motion.g animate={{ y: mood === 'thinking' ? -5 : 0, x: focus ? (i ? -5 : 5) : 0 }}>
                {wide ? (
                  <ellipse
                    cx="83"
                    cy="99"
                    rx={mood === 'confused' && i ? 9 : 14}
                    ry={mood === 'confused' && i ? 10 : 19}
                  />
                ) : (
                  <path
                    d={
                      focus || (smug && !i)
                        ? 'M65 93l34 6q-7 15-24 11q-10-3-10-17Z'
                        : 'M65 85l34 13q-6 22-24 14q-12-6-10-27Z'
                    }
                    stroke="none"
                  />
                )}
                {!wide && !focus && (
                  <path d={smug && i ? 'M66 81q18-13 36 2' : 'M63 79l38 14'} strokeWidth="6" />
                )}
                <path d="M74 98l6 2" stroke="white" opacity=".88" />
              </motion.g>
            )}
          </g>
        ))}
      </g>
      {talking ? (
        <motion.rect
          x="100"
          y="121"
          width="40"
          height="15"
          rx="8"
          animate={{ scaleY: [0.25, 1, 0.35, 0.85, 0.25] }}
          transition={{ repeat: Infinity, duration: 0.46 }}
        />
      ) : mood === 'shocked' ? (
        <ellipse cx="120" cy="132" rx="9" ry="11" />
      ) : happy ? (
        <path d="M96 123h48q-22 41-48 0" />
      ) : bad ? (
        <path d="M102 137q18-15 36 0" fill="none" />
      ) : focus || mood === 'confused' ? (
        <path d="M109 131l23-4" />
      ) : smug ? (
        <path d="M99 123q21 13 48 0q-17 27-48 0Z" strokeWidth="3" />
      ) : (
        <path d="M101 126q15 12 37-3" fill="none" />
      )}
      {mood === 'nervous' && <path d="M157 116q-14 18 0 18q12 0 0-18" fill="white" />}
    </g>
  )
}

export default function Robot({ color, seat = 0, mood = 'idle', className = '', portrait = false }) {
  const id = useId().replaceAll(':', '')
  const url = (n) => 'url(#' + id + n + ')'
  const right = seat % 2 === 1
  const round = right || seat === 4
  const shell = round
    ? 'M25 104Q19 39 103 34Q189 27 207 82Q218 127 194 147Q169 165 94 161Q21 157 25 104Z'
    : 'M31 76Q31 45 57 42L176 38Q205 39 207 69L208 130Q207 155 184 158L61 162Q30 161 30 132Z'
  const visor = round
    ? 'M47 105Q45 67 88 64L159 65Q197 67 198 104Q197 149 129 149Q46 155 47 105Z'
    : 'M53 90Q53 71 72 69L174 65Q194 64 195 84L195 125Q194 145 174 145L74 148Q53 148 53 130Z'
  return (
    <svg
      viewBox={portrait ? '0 0 240 179' : '0 0 240 280'}
      className={className}
      role="img"
      aria-label={`Robot ${seat + 1}, ${mood}`}
      overflow="visible"
      stroke="#101015"
      strokeLinejoin="round"
      strokeLinecap="round"
      strokeWidth="5"
    >
      <defs>
        <linearGradient id={id + 'shell'} x2=".23" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".05" stopColor={color} />
          <stop offset=".62" stopColor={color} />
          <stop offset="1" stopColor="#080d19" />
        </linearGradient>
        <linearGradient id={id + 'suit'} x2=".9" y2="1">
          <stop stopColor="#556075" />
          <stop offset=".37" stopColor="#252939" />
          <stop offset="1" stopColor="#0e101c" />
        </linearGradient>
        <linearGradient id={id + 'glass'} x2=".2" y2="1">
          <stop stopColor="#334151" />
          <stop offset=".5" stopColor="#121926" />
          <stop offset="1" stopColor="#080d17" />
        </linearGradient>
      </defs>
      <g transform={right ? 'translate(240 0) scale(-1 1)' : ''}>
        {!portrait && (
          <g>
            <path d="M90 148h57v34H90z" fill="#545c68" />
            <path d="M12 277l10-61q1-28 29-35l49-18h46l48 16q20 5 24 35l11 63Z" fill={url('suit')} />
            <path d="M87 164l32 14l29-14 4 16-23 91-43-89Z" fill="#fff9e7" />
            <path d="M111 186l16-8 12 13-7 12 11 47-15 20-13-15 4-51Z" fill={color} strokeWidth="4" />
            <path
              d="M91 161l37 110-65-67 17-6-23-10Z M147 161l-19 110 52-70-18-5 19-10Z"
              fill={url('suit')}
              strokeWidth="4"
            />
            <path
              d="M70 200l50 56M174 201l-40 55M30 216q-8-26 32-35"
              stroke="#98a0ad"
              opacity=".5"
              strokeWidth="3"
              fill="none"
            />
            <path d="M164 226l28-6-6-7-12 4Z" fill={color} strokeWidth="2" />
            {!right && (
              <g transform="rotate(-13 50 235)">
                <path d="M8 200h75v88H8Z" fill="#fff3d5" strokeWidth="4" />
                <path d="M18 212h41M18 220h55M18 229h34" stroke="#826c5a" strokeWidth="3" />
                <rect x="2" y="234" width="37" height="38" rx="11" fill={url('shell')} />
                {[0, 1, 2].map((i) => (
                  <rect
                    key={i}
                    x="17"
                    y={231 + i * 12}
                    width="33"
                    height="13"
                    rx="6"
                    fill={color}
                    strokeWidth="3"
                  />
                ))}
              </g>
            )}
            {right && (
              <g transform="translate(188 203) rotate(-10)">
                <path d="M-30 55L-19 9 14 16 21 66" fill={url('suit')} />
                <path
                  d="M-16 29V10l-8-10q-13-20 0-21l13 14 14-32q9-22 20-12q4 4-1 17L13-9q19 2 16 13L21 22 5 34Z"
                  fill={url('shell')}
                  strokeWidth="4"
                />
                {[0, 1, 2].map((i) => (
                  <rect
                    key={i}
                    x={-3 + i * 9}
                    y={-5 + i * 2}
                    width="12"
                    height="19"
                    rx="6"
                    fill={color}
                    strokeWidth="3"
                  />
                ))}
              </g>
            )}
          </g>
        )}
        <motion.g
          animate={{
            y: mood === 'talking' ? [0, -4, 0] : mood === 'defeated' ? 12 : [0, -2, 0],
            rotate: mood === 'victorious' ? [-6, 6, -6] : mood === 'confused' ? -10 : seat % 2 ? 5 : -3,
          }}
          transition={{
            y: { duration: mood === 'talking' ? 0.4 : 3.8, repeat: Infinity },
            rotate: { duration: 0.4, repeat: mood === 'victorious' ? Infinity : 0 },
          }}
        >
          {right ? (
            <path d="M58 59L38 13l42 20 19-19 17 34Z" fill={url('shell')} />
          ) : (
            <>
              <path d="M86 48L75 18" strokeWidth="10" />
              <path d="M85 47L75 18" stroke={color} strokeWidth="4" />
              <circle cx="74" cy="15" r="11" fill={color} />
              <circle cx="71" cy="12" r="3" fill="white" stroke="none" />
            </>
          )}
          <rect x="185" y="77" width="33" height="53" rx="14" fill={url('shell')} />
          <path d={shell} fill={url('shell')} />
          <path
            d={round ? 'M48 70Q74 26 159 47' : 'M46 68Q46 54 70 54L170 49'}
            stroke="#fff2c3"
            opacity=".7"
            strokeWidth="5"
            fill="none"
          />
          <path d={visor} fill={url('glass')} strokeWidth="7" />
          <path d="M64 124q-5-26-1-37q6-12 30-12" fill="none" stroke="#fff" opacity=".13" />
          <rect x="19" y="75" width="30" height="63" rx="13" fill={url('suit')} />
          {round ? (
            <>
              <circle cx="32" cy="105" r="24" fill={url('shell')} />
              <circle cx="30" cy="105" r="12" fill="#2a2c36" strokeWidth="3" />
              <path d="M24 105h12" stroke={color} strokeWidth="3" />
            </>
          ) : (
            <>
              <rect x="13" y="82" width="29" height="47" rx="8" fill={url('shell')} />
              <path d="M21 96h11M21 105h11M21 114h11" strokeWidth="3" />
            </>
          )}
          <g transform="translate(7 0)">
            <Face {...{ color, mood, seat }} />
          </g>
          {seat > 1 && (
            <path
              d={seat % 3 === 0 ? 'M57 44l10-38 98 2 8 35 28 16H39Z' : 'M48 59l30-40 37 13 31-28 47 50Z'}
              fill={seat === 3 ? '#363a48' : color}
            />
          )}
        </motion.g>
      </g>
    </svg>
  )
}
