import {useEffect,useId,useRef,useState,type KeyboardEvent} from 'react';
import {Check,ChevronDown} from 'lucide-react';

type Option={value:string;label:string};
type Props={label:string;value:string;options:Option[];onChange:(value:string)=>void;inline?:boolean;disabled?:boolean};

/** Theme-aware listbox. No system picker, including on mobile Safari. */
export default function AppSelect({label,value,options,onChange,inline=false,disabled=false}:Props){
 const id=useId(),root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),list=useRef<HTMLDivElement>(null);
 const [open,setOpen]=useState(false),[active,setActive]=useState(0);
 const search=useRef({text:'',time:0});
 const selected=options.findIndex(o=>o.value===value);
 const current=options[selected];
 const show=()=>{if(disabled||!options.length)return;trigger.current?.focus({preventScroll:true});setActive(Math.max(0,selected));setOpen(true)};
 const close=()=>setOpen(false);
 const choose=(index:number)=>{const option=options[index];if(!option)return;onChange(option.value);close();trigger.current?.focus({preventScroll:true})};
 useEffect(()=>{
  if(!open)return;
  const outside=(event:Event)=>{if(!root.current?.contains(event.target as Node))setOpen(false)};
  const scroll=(event:Event)=>{if(!inline&&!root.current?.contains(event.target as Node))setOpen(false)};
  document.addEventListener('pointerdown',outside,true);document.addEventListener('focusin',outside,true);
  window.addEventListener('wheel',scroll,{passive:true,capture:true});
  return()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('focusin',outside,true);window.removeEventListener('wheel',scroll,true)};
 },[open,inline]);
 useEffect(()=>{
  if(!open)return;
  const el=list.current,option=el?.children[active] as HTMLElement|undefined;
  if(!el||!option)return;
  const y=option.offsetTop, bottom=y+option.offsetHeight;
  if(y<el.scrollTop)el.scrollTop=y;else if(bottom>el.scrollTop+el.clientHeight)el.scrollTop=bottom-el.clientHeight;
 },[active,open]);
 function key(e:KeyboardEvent<HTMLButtonElement>){
  if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();close();return}
  if(e.key==='Tab'){close();return}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'||e.key==='Home'||e.key==='End'){
   e.preventDefault();if(!open){show();return}
   setActive(i=>e.key==='Home'?0:e.key==='End'?options.length-1:Math.min(options.length-1,Math.max(0,i+(e.key==='ArrowDown'?1:-1))));return
  }
  if(e.key==='Enter'||e.key===' '){e.preventDefault();if(open)choose(active);else show();return}
  if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
   const now=Date.now(),prefix=(now-search.current.time<700?search.current.text:'')+e.key.toLocaleLowerCase();search.current={text:prefix,time:now};
   const i=options.findIndex(o=>o.label.toLocaleLowerCase().startsWith(prefix));if(i>=0){e.preventDefault();if(!open)setOpen(true);setActive(i)}
  }
 }
 return <div className={'app-select'+(inline?' app-select-inline':'')+(open?' is-open':'')} ref={root}>
  <button ref={trigger} className="app-select-trigger" type="button" role="combobox" aria-label={label} aria-expanded={open} aria-haspopup="listbox" aria-controls={open?id:undefined} aria-activedescendant={open?id+'-'+active:undefined} disabled={disabled} onClick={()=>open?close():show()} onKeyDown={key}><span className="app-select-value">{current?.label||label}</span><ChevronDown size={16} aria-hidden="true"/></button>
  {open&&<div className="app-select-list" role="listbox" aria-label={label} id={id} ref={list}>{options.map((option,i)=><div key={option.value} id={id+'-'+i} role="option" aria-selected={option.value===value} className={'app-select-option'+(active===i?' is-active':'')+(option.value===value?' is-selected':'')} onClick={()=>choose(i)} onMouseEnter={()=>setActive(i)}><span>{option.label}</span>{option.value===value&&<Check size={16} aria-hidden="true"/>}</div>)}</div>}
 </div>
}
