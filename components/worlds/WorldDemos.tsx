import React, { useRef, useState } from 'react';

export function SuryaDemo() {
  return <figure className="surya-product-view"><img src="/images/project-worlds/originals/surya.webp" alt="Surya’s engraved wooden mandala, three colorful printed flower mechanisms and cyan display."/><figcaption>Original prototype photograph</figcaption></figure>;
}

const signalSteps = ['Motion sensor', 'Local recognition', 'MQTT message', 'Home Assistant'];
const signalNotes = ['Walk up to Jarvis and the PIR sensor wakes it.', 'The Maixduino interprets the command locally with no cloud call.', 'An ESP32 sends the command over MQTT.', 'Home Assistant runs the automation and the LEDs confirm it.'];
export function JarvisDemo() {
  const [step, setStep] = useState(0);
  return <div className="world-demo jarvis-demo">
    <img className="jarvis-device-art" src="/images/project-worlds/originals/jarvis-assembly.jpg" alt="The actual Jarvis enclosure and components, from the original project video."/>
    <p className="world-generated-caption">Frame from the original project video</p>
    <div className="signal-wave" aria-hidden="true">{Array.from({length:35},(_,i)=><i key={i} style={{height:`${12+Math.abs(Math.sin(i*.7))*Math.sin(i/35*Math.PI)*100}px`,opacity:step===0?1:.28}} />)}</div>
    <div className="signal-circuit" role="group" aria-label="Signal stages">{signalSteps.map((label,i)=><button key={label} aria-pressed={i===step} onClick={()=>setStep(i)} className={i<=step?'lit':''}><span>0{i+1}</span><b>{label}</b><i aria-hidden="true" /></button>)}</div>

    <p className="signal-note" aria-live="polite">{signalNotes[step]}</p>
    <button className="world-pill" onClick={()=>setStep((step+1)%4)}>{step===3?'Start again':'Next stage'} <span aria-hidden="true">→</span></button>
  </div>;
}

export function PlotterDemo() {
  const [progress,setProgress] = useState(65);
  const pathRef=useRef<SVGPathElement>(null);
  const path='M80 240 C110 65 185 60 240 135 C300 220 200 300 155 210 C115 115 270 70 320 170 C385 300 450 280 465 170 C475 90 390 60 370 135 C350 220 480 300 530 195';
  const point=pathRef.current?.getPointAtLength(pathRef.current.getTotalLength()*progress/100);
  return <div className="world-demo plotter-demo">
    <div className="plotter-visuals"><img className="plotter-carriage-art" src="/images/project-worlds/originals/plotter.webp" alt="The actual plotter’s green pen, printed carriage, rails and drawing."/><div className="plot-paper"><div className="plot-registration">X / Y <span>Sample path · {progress}%</span></div><svg viewBox="0 0 600 350" aria-label={`Illustrative vector path ${progress} percent drawn`} role="img"><path d={path} fill="none" stroke="#c9bdb0" strokeWidth="1.5" strokeDasharray="4 7"/><path ref={pathRef} d={path} fill="none" stroke="#a63230" strokeWidth="3" strokeLinecap="round" pathLength="100" strokeDasharray="100" strokeDashoffset={100-progress}/>{point&&<circle cx={point.x} cy={point.y} r="5" fill="#a63230"/>}</svg><div className="plot-registration"><span>Bounded canvas</span><span>Pen down → pen up</span></div></div></div>
    <p className="world-generated-caption">Original prototype photograph · sample path is illustrative</p>
    <label className="world-slider">Follow the pen<input type="range" min="0" max="100" value={progress} aria-label="Drawing progress" onChange={e=>setProgress(Number(e.target.value))}/><span><b>Voice</b><b>Vector</b><b>Paper</b></span></label>
  </div>;
}
