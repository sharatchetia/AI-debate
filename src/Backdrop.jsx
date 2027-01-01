import { useId } from 'react'
export default function Backdrop({ court = true }) {
  const id = useId().replaceAll(':', ''),
    url = (n) => 'url(#' + id + n + ')'
  return (
    <svg className="backdrop" viewBox="0 0 900 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={id + 'wood'} x2="0" y2="1">
          <stop stopColor="#3a201c" />
          <stop offset=".33" stopColor="#97512b" />
          <stop offset=".7" stopColor="#492621" />
          <stop offset="1" stopColor="#2b171a" />
        </linearGradient>
        <linearGradient id={id + 'sun'} x2=".1" y2="1">
          <stop stopColor="#fff3b1" />
          <stop offset=".4" stopColor="#ffbb54" />
          <stop offset="1" stopColor="#b05222" />
        </linearGradient>
        <linearGradient id={id + 'beam'} x2=".55" y2="1">
          <stop stopColor="#ffe98a" stopOpacity=".5" />
          <stop offset="1" stopColor="#ffd783" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id + 'v'} r=".7">
          <stop offset=".35" stopOpacity="0" />
          <stop offset="1" stopOpacity=".78" />
        </radialGradient>
        <pattern id={id + 'dots'} width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r=".9" fill="#000" opacity=".3" />
        </pattern>
        <pattern id={id + 'panels'} width="72" height="206" patternUnits="userSpaceOnUse">
          <rect width="72" height="206" fill={url('wood')} />
          <path d="M3 203V3H68V203Z" fill="none" stroke="#341c1b" strokeWidth="7" />
          <rect
            x="10"
            y="10"
            width="52"
            height="186"
            fill="none"
            stroke="#e39148"
            strokeOpacity=".48"
            strokeWidth="2"
          />
        </pattern>
      </defs>
      <path d="M0 0H900V480H0Z" fill={court ? url('panels') : '#211d34'} />
      {court ? (
        <g>
          <rect
            x="312"
            y="-27"
            width="276"
            height="235"
            fill={url('wood')}
            stroke="#331d1e"
            strokeWidth="12"
          />
          <path d="M339 190V9H561V190Z" fill="none" stroke="#cc8747" strokeWidth="3" />
          <path d="M332 187V1H568V187" fill="none" stroke="#4e261e" strokeWidth="9" />
          {[false, true].map((f) => (
            <g key={String(f)} transform={f ? 'translate(900 0) scale(-1 1)' : ''}>
              <path d="M-2 0H282L-5 303Z" fill="#553121" />
              {[0, 1].map((i) => (
                <g key={i} transform={`translate(${i * 117 - 26} -8) skewY(9)`}>
                  <path
                    d="M0 260V52a53 53 0 0 1 106 0V260Z"
                    fill={url('sun')}
                    stroke="#361819"
                    strokeWidth="9"
                  />
                  <path
                    d="M53 0v252M0 59h106M0 123h106M0 185h106M20 18l33 41 36-41"
                    fill="none"
                    stroke="#6e3821"
                    strokeWidth="6"
                  />
                </g>
              ))}
              {[208, 273].map((x) => (
                <g key={x} transform={`translate(${x} 0)`}>
                  <path d="M0 0h52l-5 270H5Z" fill={url('wood')} stroke="#341619" strokeWidth="5" />
                  <path
                    d="M10 0v239M21 0v235M33 0v236"
                    stroke="#e0a056"
                    strokeOpacity=".55"
                    strokeWidth="5"
                  />
                  <path d="M-4 0h60v27H-4zM0 34h52" fill={url('wood')} stroke="#381d1b" strokeWidth="5" />
                </g>
              ))}
              <path d="M0 239h330v124H0Z" fill={url('panels')} stroke="#361717" strokeWidth="12" />
              <path d="M0 239h330" stroke="#f5a652" strokeWidth="4" />
              <path d="M-5 0H58L420 352H244ZM103 0h69l370 340H407Z" fill={url('beam')} />
            </g>
          ))}
          <g fill="#542f24" stroke="#c68942">
            <circle cx="450" cy="99" r="74" strokeWidth="6" />
            <circle cx="450" cy="99" r="65" strokeWidth="2" strokeDasharray="3 5" />
            <g stroke="#f5ba5d" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M450 60v75m-34-54q13 6 34-7 23 13 34 7m-52 57h36m-26-6h16" fill="none" />
              <circle cx="450" cy="77" r="5" fill="#e2a647" />
              {[420, 480].map((x) => (
                <g key={x} transform={`translate(${x} 81)`}>
                  <path d="M-17 28L0 0l17 28Z" fill="none" strokeWidth="2.5" />
                  <path d="M-16 28q16 21 32 0Z" fill="#f6bc5d" strokeWidth="3" />
                </g>
              ))}
            </g>
          </g>
          <path d="M380 278v-68q0-34 70-34t70 34v68" fill="#641f20" stroke="#361b1b" strokeWidth="10" />
          <rect
            x="270"
            y="245"
            width="360"
            height="200"
            fill={url('panels')}
            stroke="#33191b"
            strokeWidth="15"
          />
          <path d="M251 240h398v16H251Z" fill={url('wood')} stroke="#2e1719" strokeWidth="6" />
          <path d="M257 242h386" stroke="#eeae60" strokeWidth="3" />
        </g>
      ) : (
        <g>
          {Array.from({ length: 17 }, (_, i) => (
            <path
              key={i}
              d={`M450 290L${(i - 5) * 150} 0H${(i - 5) * 150 + 65}Z`}
              fill="#7162a7"
              opacity=".23"
            />
          ))}
          <path d="M0 285H900M0 306H900" stroke="gold" strokeWidth="4" opacity=".45" />
        </g>
      )}
      <rect width="900" height="480" fill={url('v')} />
      <rect width="900" height="480" fill={url('dots')} />
      {Array.from({ length: 36 }, (_, i) => (
        <circle
          key={i}
          r={(i % 3) * 0.7 + 0.5}
          cx={(i * 139 + 72) % 900}
          cy={(i * i * 11 + 47) % 363}
          fill="#ffdd78"
          opacity=".55"
        />
      ))}
    </svg>
  )
}
