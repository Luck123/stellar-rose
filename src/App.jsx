import React, { useEffect, useRef, useState } from 'react';
import Palette from '@tabler/icons-react/icons/IconPalette';
import Sound from '@tabler/icons-react/icons/IconWaveform';
import Maximize from '@tabler/icons-react/icons/IconMaximize';
import Minimize from '@tabler/icons-react/icons/IconMinimize';
import Orbit from '@tabler/icons-react/icons/IconView360Arrow';
import Zoom from '@tabler/icons-react/icons/IconZoomIn';
import Reset from '@tabler/icons-react/icons/IconRotate';
import Close from '@tabler/icons-react/icons/IconX';
import Down from '@tabler/icons-react/icons/IconChevronDown';
import Diamond from '@tabler/icons-react/icons/IconSquareRotatedFilled';
import roseIcon from './assets/rose.png';
import { defaults, presets, loadPalette, savePalette } from './palette';
import { createStage } from './renderer';
import { soundtrack } from './music';

const colors = [['petal','花瓣主色'],['light','折射光色'],['edge','边缘光色']];
const sliders = [['rim','边缘光强度'],['glass','玻璃通透度'],['galaxy','银河亮度'],['glow','辉光强度'],['exposure','环境曝光']];
const switches = [['rotate','自动旋转'],['orbit','银河星带'],['ripples','水面涟漪'],['crystals','水晶簇']];

function ColorPanel({prefs, change, close, save}) {
  const [expanded,setExpanded]=useState(false);
  const scroll=useRef(null);
  const update=patch=>change(current=>({...current,...patch}));
  function toggle(){
    if(!expanded) requestAnimationFrame(()=>scroll.current?.scrollTo({top:scroll.current.scrollHeight,behavior:'smooth'}));
    setExpanded(!expanded);
  }
  return <aside id="colors" className="panel" aria-label="光影调色">
    <div className="panelTitle">
      <div><h2>光影调色</h2><small>LIGHT &amp; COLOR</small></div>
      <button className="close" aria-label="关闭调色面板" onClick={close}><Close/></button>
    </div>
    <div className="panelBody" ref={scroll}>
      <section className="presets">
        <div aria-live="polite">{prefs.name}</div>
        <div className="palette">
          {presets.map(p=><button key={p.name} type="button" title={p.name} aria-label={p.name}
            aria-pressed={prefs.name===p.name} onClick={()=>update(p)}
            style={{'--shade':p.petal,'--glint':p.light,'--halo':p.edge}}/>)}
        </div>
      </section>
      <section className="tints">
        {colors.map(([id,label])=><label key={id}>
          <span className="sample" style={{backgroundColor:prefs[id]}}/>
          <span>{label}</span><output>{prefs[id]}</output><Down/>
          <input type="color" aria-label={label} value={prefs[id]}
            onChange={e=>update({name:'自定义配色',[id]:e.target.value.toUpperCase()})}/>
        </label>)}
      </section>
      <section className="sliders">
        {sliders.map(([id,label])=><label key={id}>
          <span>{label}</span>
          <input type="range" min="0" max="100" step="1" value={prefs[id]} aria-label={label}
            aria-valuetext={prefs[id]+'%'} style={{'--fill':prefs[id]+'%'}} onChange={e=>update({[id]:Number(e.target.value)})} />
          <output>{prefs[id]}%</output>
        </label>)}
      </section>
      <button className="env" aria-expanded={expanded} onClick={toggle}>环境设置<Down/></button>
      {expanded && <div className="envGrid">
        {switches.map(([id,label])=><label key={id}>{label}
          <input type="checkbox" role="switch" checked={prefs[id]} onChange={()=>update({[id]:!prefs[id]})}/>
        </label>)}
      </div>}
    </div>
    <div className="apply">
      <button onClick={()=>change(defaults)}><Reset className="undo"/>恢复默认</button>
      <button className="save" onClick={save}>保存配色</button>
    </div>
  </aside>;
}

export function App() {
  const canvas=useRef(null), stage=useRef(null), sound=useRef(null), timer=useRef(null);
  const [prefs,setPrefs]=useState(loadPalette);
  const [panel,setPanel]=useState(false);
  const [full,setFull]=useState(false);
  const [playing,setPlaying]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState(false);

  useEffect(()=>{
    try {stage.current=createStage(canvas.current,prefs);}
    catch(e){console.error(e);setError(true);}
    sound.current=soundtrack();
    const sync=()=>setFull(!!document.fullscreenElement);
    const escape=e=>{if(e.key==='Escape') setPanel(false)};
    document.addEventListener('fullscreenchange',sync);
    window.addEventListener('keydown',escape);
    return ()=>{
      stage.current?.dispose();
      sound.current?.pause();
      clearTimeout(timer.current);
      document.removeEventListener('fullscreenchange',sync);
      window.removeEventListener('keydown',escape);
    };
  },[]);
  useEffect(()=>stage.current?.configure(prefs,panel),[prefs,panel]);

  function notify(text){
    clearTimeout(timer.current);
    setMessage(text);
    timer.current=setTimeout(()=>setMessage(''),2100);
  }
  async function toggleSound(){
    try{
      if(playing) sound.current.pause();
      else await sound.current.play();
      setPlaying(!playing);
    } catch {notify('当前浏览器无法播放声音');}
  }
  async function toggleFullscreen(){
    try {
      if(document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {notify('此浏览器不支持网页全屏');}
  }
  function save(){
    notify(savePalette(prefs)?'配色已保存到此浏览器':'浏览器未允许保存，配色仅本次生效');
  }
  const soundHint=playing?'关闭音乐':'开启音乐';
  const fullHint=full?'退出全屏':'全屏';
  return <main className={panel?'editing':''}>
    <canvas ref={canvas} tabIndex="0" role="img" aria-label="水晶玫瑰，拖动或按方向键旋转，滚轮或加减键缩放，Home 键重置视角"/>
    {error && <p className="error">当前浏览器无法启动 WebGL 2，请启用图形加速后刷新。</p>}
    <header>
      <div className="brand"><h1>星河玫瑰</h1><small>STELLAR ROSE</small></div>
      <nav aria-label="场景控制">
        <button aria-label="光影调色" title="光影调色" aria-expanded={panel} onClick={()=>setPanel(v=>!v)}><Palette/></button>
        <button aria-label={soundHint} title={soundHint} aria-pressed={playing} onClick={toggleSound}><Sound/></button>
        <button aria-label={fullHint} title={fullHint} onClick={toggleFullscreen}>{full?<Minimize/>:<Maximize/>}</button>
      </nav>
    </header>
    {panel && <ColorPanel prefs={prefs} change={setPrefs} close={()=>setPanel(false)} save={save}/>}
    <footer>
      <div className="hints"><span><Orbit/>拖动旋转</span><span><Zoom/><span className="mouse">滚轮缩放</span><span className="touch">双指缩放</span></span></div>
      <button className="replay" onClick={()=>stage.current?.replay()}>
        <span className="badge"><Diamond/><img src={roseIcon} alt=""/></span>重新生长
      </button>
      <button className="reset" onClick={()=>stage.current?.home()}><Reset className="undo"/>重置视角</button>
    </footer>
    <div className="toast" role="status">{message}</div>
  </main>;
}

