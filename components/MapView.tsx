'use client';
import {memo,useEffect,useRef,useState,useCallback} from 'react';
import type {Map as LeafletMap} from 'leaflet';
import LeafletFallback, {type MapPin,type Props as LeafletProps} from './LeafletFallback';
export type {MapPin};
type Coords=[number,number];
type Options={animate?:boolean;duration?:number};
export interface MapHandle {
 getCenter():{lat:number;lng:number};getZoom():number;
 setView(coords:Coords,zoom:number,opts?:Options):void;
 flyTo(coords:Coords,zoom:number,opts?:Options):void;
 focusPin(coords:Coords,zoom:number):void;
}
interface Props extends Omit<LeafletProps,'onReady'>{onReady:(map:MapHandle)=>void; controlsVisible?:boolean; lang?:string; onExplore?:(ids:number[])=>void}
const STYLE='https://tiles.openfreemap.org/styles/liberty';
const CDN='https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.0/dist/';
let library:Promise<any>|undefined;
function loadLibrary(){
 if(library)return library;
 library=new Promise((resolve,reject)=>{
  const link=document.createElement('link');link.rel='stylesheet';link.href=CDN+'maplibre-gl.css';document.head.appendChild(link);
  const script=document.createElement('script');script.src=CDN+'maplibre-gl.js';script.async=true;
  const timer=setTimeout(()=>reject(new Error('Map library timeout')),12000);
  script.onload=()=>{clearTimeout(timer);resolve((window as any).maplibregl)};
  script.onerror=()=>{clearTimeout(timer);reject(new Error('Map library unavailable'))};document.head.appendChild(script);
 });return library;
}
function MapView(props:Props){
 const latest=useRef(props);latest.current=props;
 const container=useRef<HTMLDivElement>(null), engine=useRef<any>(null), api=useRef<any>(null), markers=useRef<any[]>([]);
 const [fallback,setFallback]=useState(false),[ready,setReady]=useState(false),[tilt,setTilt]=useState(false);
 const saved=useRef<Coords>(props.center);
 const savedZoom=useRef(15);
 const [moved,setMoved]=useState(false); const [gpsBusy,setGpsBusy]=useState(false); const [gpsError,setGpsError]=useState(false);
 const fallbackReady=useCallback((m:LeafletMap)=>{latest.current.onReady({getCenter:()=>m.getCenter(),getZoom:()=>m.getZoom(),setView:(p,z,o)=>{m.setView(p,z,o)},flyTo:(p,z,o)=>{m.flyTo(p,z,o)},focusPin:(p,z)=>{m.setView(m.unproject(m.project(p,z).add([0,110]),z),z,{animate:true})}})},[]);
 const refresh=useCallback(()=>{
  const map=engine.current,gl=api.current;if(!map||!gl||!map.getSource('belly-cats'))return;
  markers.current.forEach(m=>m.remove());markers.current=[];
  if(map.getZoom()<15||latest.current.picking)return;
  const bounds=map.getBounds();
  const visible=latest.current.pins.filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&bounds.contains([p.lng,p.lat])).slice(0,100);
  for(const p of visible){
   const button=document.createElement('button');button.type='button';button.setAttribute('aria-label','cat #'+p.id+' / '+p.belly_status);
   const color={safe:'#34D399',caution:'#FBBF24',danger:'#FB7185'}[p.belly_status];
   Object.assign(button.style,{width:'44px',height:'44px',borderRadius:'50%',border:'3px solid '+color,background:'#fffaf2',overflow:'hidden',cursor:'pointer',boxShadow:'0 2px 5px #0004',padding:'0'});
   if(p.last_seen_at&&Date.now()-Date.parse(p.last_seen_at)>60*86400000)button.style.opacity='.6';
   const url=p.photo_urls?.[0];if(url&&/^https?:\/\//i.test(url)){const img=document.createElement('img');img.src=url;img.alt='';img.decoding='async';img.loading='lazy';Object.assign(img.style,{width:'100%',height:'100%',objectFit:'cover'});img.onerror=()=>{img.remove();button.textContent='🐱'};button.appendChild(img)}else button.textContent='🐱';
   button.onclick=e=>{e.stopPropagation();latest.current.onMarkerClick(p)};
   markers.current.push(new gl.Marker({element:button,anchor:'center'}).setLngLat([p.lng,p.lat]).addTo(map));
  }
 },[]);
 const sync=useCallback(()=>{
  const map=engine.current,source=map?.getSource('belly-cats');if(!source)return;
  source.setData({type:'FeatureCollection',features:latest.current.pins.filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng)).map(p=>({type:'Feature',geometry:{type:'Point',coordinates:[p.lng,p.lat]},properties:{id:p.id,color:{safe:'#34D399',caution:'#FBBF24',danger:'#FB7185'}[p.belly_status]}}))});refresh();
 },[refresh]);
 useEffect(()=>{
  if(fallback)return;let disposed=false;let map:any;let timeout:ReturnType<typeof setTimeout>;
  function fail(){if(disposed)return;if(map){try{const c=map.getCenter();saved.current=[c.lat,c.lng]}catch{}}setFallback(true)}
  timeout=setTimeout(fail,20000);
  loadLibrary().then(gl=>{
   if(disposed)return;if(!gl||(typeof gl.supported==='function'&&!gl.supported()))throw new Error('WebGL unavailable');
   try{const v=JSON.parse(localStorage.getItem('bellytown-camera')||'null');if(v&&Array.isArray(v.center)&&v.center.length===2&&v.center.every(Number.isFinite)&&Number.isFinite(v.zoom)){saved.current=v.center;savedZoom.current=Math.min(19,Math.max(3,v.zoom));}}catch{}
   api.current=gl;map=new gl.Map({container:container.current,style:STYLE,center:[saved.current[1],saved.current[0]],zoom:savedZoom.current,pitch:0,bearing:0,maxPitch:60,antialias:false,dragRotate:false,pitchWithRotate:false});engine.current=map;
   map.getCanvas().addEventListener('webglcontextlost',fail,{once:true});
   
   map.on('dragstart',()=>{latest.current.onUserMove();setMoved(true)});
   map.on('moveend',()=>{const c=map.getCenter();saved.current=[c.lat,c.lng];savedZoom.current=map.getZoom();try{localStorage.setItem('bellytown-camera',JSON.stringify({center:saved.current,zoom:savedZoom.current}))}catch{};refresh()});
   map.on('click',(e:any)=>{if(!map.getLayer('belly-points')||!map.queryRenderedFeatures(e.point,{layers:['belly-clusters','belly-points']}).length)latest.current.onMapClick()});
   map.once('load',()=>{
    if(disposed)return;clearTimeout(timeout);
    const style=map.getStyle();for(const l of style.layers){try{
     if(l.type==='background')map.setPaintProperty(l.id,'background-color','#f2ecdf');
     if(l.type==='fill'&&l['source-layer']==='water')map.setPaintProperty(l.id,'fill-color','#afcdd2');
     if(l.type==='fill'&&/park|grass|wood|forest/i.test(l.id))map.setPaintProperty(l.id,'fill-color','#b8c5a4');
     if(l.type==='fill'&&l['source-layer']==='building')map.setPaintProperty(l.id,'fill-color','#e8d9c1');
     if(l.type==='fill-extrusion')map.setLayoutProperty(l.id,'visibility','none');
    }catch{}}
    const source=Object.keys(style.sources).find(k=>style.sources[k].type==='vector');
    if(source)try{map.addLayer({id:'belly-buildings',source,'source-layer':'building',type:'fill-extrusion',minzoom:15,layout:{visibility:'none'},paint:{'fill-extrusion-color':'#e8d9c1','fill-extrusion-height':['coalesce',['to-number',['get','render_height'],8],8],'fill-extrusion-base':['to-number',['get','render_min_height'],0],'fill-extrusion-opacity':.85}},style.layers.find((l:any)=>l.type==='symbol')?.id)}catch{}
    map.addSource('belly-cats',{type:'geojson',data:{type:'FeatureCollection',features:[]},cluster:true,clusterMaxZoom:14,clusterRadius:55});
    map.addLayer({id:'belly-clusters',type:'circle',source:'belly-cats',filter:['has','point_count'],paint:{'circle-color':'#f3bd79','circle-radius':24,'circle-stroke-width':2,'circle-stroke-color':'#503323'}});
    map.addLayer({id:'belly-count',type:'symbol',source:'belly-cats',filter:['has','point_count'],layout:{'text-field':['get','point_count_abbreviated'],'text-size':13,'text-font':['Noto Sans Regular']},paint:{'text-color':'#503323'}});
    map.addLayer({id:'belly-points',type:'circle',source:'belly-cats',filter:['!',['has','point_count']],paint:{'circle-color':['get','color'],'circle-radius':7,'circle-stroke-width':2,'circle-stroke-color':'#fff'}});
    map.on('click','belly-clusters',async(e:any)=>{const f=e.features?.[0];if(!f)return;try{const z=await map.getSource('belly-cats').getClusterExpansionZoom(f.properties.cluster_id);map.easeTo({center:f.geometry.coordinates,zoom:z})}catch{}});
    map.on('click','belly-points',(e:any)=>{const p=latest.current.pins.find(p=>p.id===Number(e.features?.[0]?.properties.id));if(p)latest.current.onMarkerClick(p)});
    sync();setReady(true);
    const move=(p:Coords,z:number,o?:Options)=>map[o?.animate===false?'jumpTo':'easeTo']({center:[p[1],p[0]],zoom:z,duration:(o?.duration??.5)*1000});
    latest.current.onReady({getCenter:()=>map.getCenter(),getZoom:()=>map.getZoom(),setView:move,flyTo:(p,z,o)=>map.flyTo({center:[p[1],p[0]],zoom:z,duration:(o?.duration??1)*1000}),focusPin:(p,z)=>map.easeTo({center:[p[1],p[0]],zoom:z,offset:[0,-110],duration:400})});
   });
  }).catch(fail);
  return()=>{disposed=true;clearTimeout(timeout);markers.current.forEach(m=>m.remove());markers.current=[];engine.current=null;map?.remove()};
 },[fallback,refresh,sync]);
 useEffect(()=>{sync()},[props.pins,props.picking,sync]);
 useEffect(()=>{if(props.picking&&engine.current){engine.current.easeTo({pitch:0,bearing:0,duration:0});setTilt(false);if(engine.current.getLayer('belly-buildings'))engine.current.setLayoutProperty('belly-buildings','visibility','none')}},[props.picking]);
 
 function explore(){const map=engine.current;if(!map)return;const b=map.getBounds(),c=map.getCenter();const ids=props.pins.filter(p=>b.contains([p.lng,p.lat])).sort((a,b)=>Math.hypot(a.lat-c.lat,a.lng-c.lng)-Math.hypot(b.lat-c.lat,b.lng-c.lng)).map(p=>p.id);setMoved(false);props.onExplore?.(ids);}
 const labels:Record<string,string[]>={th:['ตำแหน่งฉัน','ค้นหาแมวบริเวณนี้','เข้าถึงตำแหน่งไม่ได้'],en:['My location','Search this area','Location unavailable'],zh:['我的位置','搜索此区域','无法获取位置'],ja:['現在地','このエリアを探す','位置情報を取得できません'],ko:['내 위치','이 지역 검색','위치를 가져올 수 없습니다']};
 const words=labels[props.lang||'th']||labels.en;
 function locate(){if(!navigator.geolocation){setGpsError(true);return;}setGpsBusy(true);setGpsError(false);navigator.geolocation.getCurrentPosition(p=>{setGpsBusy(false);latest.current.onUserMove();engine.current?.easeTo({center:[p.coords.longitude,p.coords.latitude],zoom:16,duration:350})},()=>{setGpsBusy(false);setGpsError(true)},{timeout:8000,maximumAge:60000});}
 if(fallback)return <LeafletFallback {...props} center={saved.current} onReady={fallbackReady}/>;
 return <div className="belly-map-engine"><div ref={container} className="belly-map-canvas"/>{ready&&props.controlsVisible!==false&&!props.picking&&<><div className="belly-map-tools"><button type="button" aria-label={words[0]} title={words[0]} disabled={gpsBusy} onClick={locate}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/></svg></button><button type="button" aria-label="Toggle 2D / 3D" aria-pressed={tilt} onClick={()=>{const map=engine.current,next=!tilt;setTilt(next);if(map.getLayer('belly-buildings'))map.setLayoutProperty('belly-buildings','visibility',next?'visible':'none');map.easeTo({pitch:next?55:0,bearing:next?-22:0,duration:350})}}>{tilt?'2D':'3D'}</button><div className="belly-map-desktop-zoom"><button aria-label="Zoom in" onClick={()=>engine.current?.zoomIn()}>+</button><button aria-label="Zoom out" onClick={()=>engine.current?.zoomOut()}>−</button></div></div>{moved&&<button type="button" className="belly-area-search" onClick={explore}>{words[1]}</button>}{gpsError&&<button className="belly-map-error" onClick={()=>setGpsError(false)} role="alert">{words[2]} ×</button>}</>}</div>;
}
export default memo(MapView);
