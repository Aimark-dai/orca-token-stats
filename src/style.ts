export const css = `
:root{
 --bg:#f6f5f1;--surface:#fff;--surface-2:rgba(15,18,26,.04);
 --border:rgba(15,18,26,.075);--shadow:0 2px 10px rgba(15,18,26,.035),0 1px 2px rgba(15,18,26,.03);
 --ink:#161922;--ink-2:#656976;--ink-3:#8a8f9b;--accent:#c87a18;--highlight:#945008;
 --sky:#287ed3;--green:#159570;--violet:#8562ce;--gold:var(--accent);--slate:#8a96a6;
 --track:rgba(15,18,26,.08);--scroll-thumb:rgba(30,36,46,.23);
 --tab:#161922;--tab-ink:white;--tab-glow:none;
 --bar-top:#929bab;--bar-end:#d2d6db;--glow:rgba(242,180,92,.09);
 --rise:#137957;--fall:#b6453f;--pad:clamp(12px,4vw,22px);--gap:clamp(10px,3vw,14px);
 --ease:180ms cubic-bezier(.22,1,.36,1);color-scheme:light
}
:root.dark{
 --bg:#0a0b0f;--surface:linear-gradient(180deg,rgba(255,255,255,.045),rgba(255,255,255,.018));
 --surface-2:rgba(255,255,255,.028);--border:rgba(255,255,255,.075);
 --shadow:inset 0 1px 0 rgba(255,255,255,.085);
 --ink:#f5f6f8;--ink-2:#8e96a8;--ink-3:#5b6273;--accent:#f2b45c;--highlight:#f8cf88;
 --sky:#5ba8ff;--green:#43cfa0;--violet:#a78bfa;--slate:#8492a5;
 --track:rgba(255,255,255,.08);--scroll-thumb:rgba(202,210,226,.26);
 --tab:linear-gradient(#46351f,#312518);--tab-ink:#ffd591;
 --tab-glow:inset 0 1px 0 #ffe2b441,inset 0 0 0 1px #f2b45c35,0 2px 5px #0003;
 --bar-top:rgba(163,174,191,.65);--bar-end:rgba(114,126,145,.26);--glow:rgba(242,180,92,.13);
 --rise:#56d6aa;--fall:#f78f84;color-scheme:dark
}
*{box-sizing:border-box;scrollbar-width:thin;scrollbar-color:var(--scroll-thumb) transparent}
/* Chromium 的标准滚动条会带箭头，改用自绘的窄轨。 */
@supports selector(::-webkit-scrollbar){
 *{scrollbar-width:auto;scrollbar-color:auto}
 ::-webkit-scrollbar{width:4px;height:4px}
 ::-webkit-scrollbar-track,::-webkit-scrollbar-corner{background:transparent}
 ::-webkit-scrollbar-thumb{background:var(--scroll-thumb);border-radius:999px}
 ::-webkit-scrollbar-button{display:none;width:0;height:0}
}
html,body{margin:0;background:var(--bg);color:var(--ink)}
body{font:13px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;
 font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
::selection{background:color-mix(in srgb,var(--accent) 30%,transparent)}
main{max-width:1040px;margin:auto;padding:var(--pad)}
header,h1,.line,.right,nav,.legend,.share,.measure,.metrics,.cache,.stepper,.picker,.average{display:flex;align-items:center}
header,.line,.legend{justify-content:space-between;gap:5px}
h1,h2,p{margin:0}
h1{gap:8px;font-size:16px;font-weight:660;letter-spacing:-.025em}
h1 svg{color:var(--accent)}
h2{font-size:13px;letter-spacing:-.01em;font-weight:640}
button{font:inherit;font-variant-numeric:tabular-nums;color:inherit;border:0;background:none;padding:0;cursor:pointer;
 transition:background-color var(--ease),color var(--ease),box-shadow var(--ease)}
button:disabled{cursor:default;opacity:.38}
button:focus-visible,.picker:focus-within{outline:2px solid var(--accent);outline-offset:1px}
.right{gap:4px;color:var(--ink-2)}
.right button{display:grid;place-items:center;border-radius:8px;width:28px;height:28px}
.right button:hover,.right button[aria-expanded=true],#settings button:hover,#settings button[aria-pressed=true]{
 color:var(--ink);background:var(--track)}
#reload:disabled svg{animation:rotate 1s linear infinite}
@keyframes rotate{to{transform:rotate(360deg)}}
.head{margin-bottom:var(--gap)}
nav{padding:3px;margin-top:12px;background:var(--surface-2);border:1px solid var(--border);border-radius:30px}
nav button{flex:1;min-width:0;white-space:nowrap;line-height:29px;color:var(--ink-2);font-size:12px;border-radius:24px}
nav button:hover{color:var(--ink);background:var(--surface-2)}
nav button[aria-pressed=true]{color:var(--tab-ink);background:var(--tab);box-shadow:var(--tab-glow);font-weight:620}
#settings:not([hidden]){display:flex;gap:4px;margin-bottom:var(--gap)}
#settings button{flex:auto;font-size:11px;border-radius:8px;padding:7px 3px;border:1px solid var(--border)}
#settings button:disabled{display:none}
.body{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--gap)}
.hero,.metrics,section{min-width:0;border-radius:14px;border:1px solid var(--border);background:var(--surface);
 box-shadow:var(--shadow);padding:clamp(13px,4.2vw,20px)}
.hero{background:radial-gradient(ellipse 68% 55% at 12% 0%,var(--glow),transparent 72%),var(--surface)}
small,.summary .line,.legend span,.day,.average{color:var(--ink-2);font-size:11px}
.summary .line{font-size:12px}
.summary small{text-align:right;max-width:72%}
.measure{gap:12px;flex-wrap:wrap;margin-top:6px}
.amount{font-size:42px;font-weight:700;line-height:1.15;letter-spacing:-.04em}
.amount span{font-size:15px;font-weight:550;margin-left:6px;letter-spacing:0;color:var(--ink-2)}
.delta{color:var(--ink-2);font-weight:550;font-size:11px;white-space:nowrap;background:color-mix(in srgb,currentColor 10%,transparent);
 box-shadow:inset 0 0 0 1px color-mix(in srgb,currentColor 13%,transparent);border-radius:20px;padding:3px 8px}
.rise{color:var(--rise)}.fall{color:var(--fall)}
.composition{margin-top:16px}
.composition small{display:block;margin-bottom:6px}
.share{height:6px;gap:2px}
.share i,.track i{height:100%;display:block;background:var(--color);border-radius:3px}
.legend{margin-top:12px;align-items:start}
.legend span{display:block;white-space:nowrap}
.legend strong{display:block;font-size:clamp(12px,3.6vw,15px);margin-top:3px;font-weight:600}
.legend:has(>div:nth-child(4)){display:grid;grid-template-columns:1fr 1fr;row-gap:10px}
.dot{display:inline-block;width:6px;height:6px;margin-right:5px;border-radius:50%;background:var(--color);vertical-align:1px}
.metrics{padding:15px clamp(10px,3.5vw,20px);justify-content:space-between;gap:0}
.metric{flex:auto;padding:0 clamp(9px,3vw,24px);min-width:0}
.metric+.metric{border-left:1px solid var(--border)}
.metric:first-child{padding-left:0}.metric:last-child{padding-right:0}
.metric small{display:block;white-space:nowrap}
.metric strong{display:block;font-size:clamp(15px,4.65vw,22px);font-weight:650;letter-spacing:-.025em;margin-top:3px}
.cache{gap:clamp(5px,1.8vw,16px)}
.cache svg{flex:none}
.breakdown>.line{min-height:25px}
.models{max-height:220px;overflow:auto;margin:2px -6px -6px}
.model{height:44px;padding:8px 6px 7px;border-radius:7px;transition:background var(--ease)}
.model:hover{background:var(--surface-2)}
.model .line{display:grid;grid-template-columns:minmax(0,1fr) auto 46px;gap:5px;font-size:12px}
.model b{font-weight:550;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.percent{text-align:right;color:var(--ink-2);font-size:11px}
.track{height:3px;margin-top:7px;background:var(--track);border-radius:3px}
.trend{display:flex;flex-direction:column}
.stepper{border-radius:18px;border:1px solid var(--border);background:var(--surface-2);color:var(--ink-2)}
.stepper button,.picker{display:grid;place-items:center;width:24px;height:24px;border-radius:16px}
.stepper svg{width:14px;height:14px;stroke:currentColor;fill:none;stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round}
.picker{position:relative;display:flex;justify-content:center;gap:5px;width:89px;cursor:pointer;white-space:nowrap;
 font:12px/1.1 ui-monospace,Consolas,monospace;color:var(--ink);border-radius:4px}
.picker:before,.picker:after{content:"";position:absolute;width:1px;height:11px;background:var(--border)}
.picker:before{left:0}.picker:after{right:0}
.stepper button:enabled:hover,.picker:hover{color:var(--highlight);background:var(--track)}
.picker input,.picker input::-webkit-calendar-picker-indicator{position:absolute;inset:0;width:100%;height:100%;padding:0;margin:0;
 opacity:0;cursor:pointer;border:0}
.average{justify-content:flex-end;font:11px ui-monospace,Consolas,monospace;gap:5px;margin-top:12px}
.average span{font:11px/1.2 "Segoe UI","Microsoft YaHei",sans-serif}
.average:before{content:"";width:15px;border-top:1px dashed var(--ink-3)}
.chart{position:relative;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));flex:1;min-height:108px;margin:28px 0 24px}
.guide{position:absolute;left:0;width:100%;height:2px;color:var(--ink-2);opacity:.47;pointer-events:none}
.tick{position:relative;min-width:0;border-radius:6px;color:var(--ink-2)}
.bar{position:absolute;bottom:0;left:50%;transform:translateX(-50%);width:56%;max-width:38px;
 height:max(2px,var(--height));overflow:visible;transition:filter var(--ease)}
.bar stop{transition:stop-color var(--ease)}
.bar stop:first-child{stop-color:var(--bar-top)}.bar stop:last-child{stop-color:var(--bar-end)}
.day,.tip,.empty{position:absolute;left:50%;transform:translateX(-50%);white-space:nowrap}
.day{top:calc(100% + 8px);font-size:10.5px;color:inherit}
.empty{bottom:0}
.tip{bottom:calc(var(--height) + 5px);font-size:10.5px;font-weight:650;letter-spacing:-.015em;opacity:0;
 pointer-events:none;z-index:1;transition:opacity var(--ease);color:var(--highlight)}
.tick:first-of-type .tip{left:0;transform:none}
.tick:last-of-type .tip{right:0;left:auto;transform:none}
.tick:is([aria-pressed=true],:hover,:focus-visible){color:var(--highlight);font-weight:600}
.tick:is([aria-pressed=true],:hover,:focus-visible) .bar{filter:drop-shadow(0 2px 5px #d9852638)}
.tick:is([aria-pressed=true],:hover,:focus-visible) stop:first-child{stop-color:#f8d38b}
.tick:is([aria-pressed=true],:hover,:focus-visible) stop:last-child{stop-color:#d98526}
.tick:is([aria-pressed=true],:hover,:focus-visible) .tip{opacity:1}
.chart:has(.tick:is(:hover,:focus-visible)) .tick:not(:hover,:focus-visible) .tip{opacity:0}
.problem{font-size:12px;padding:10px;color:var(--ink-2)}
@media(max-width:359px){
 .amount{font-size:36px}.measure{gap:8px}.metric{padding:0 7px}.cache{gap:4px}
 .metric small,.legend span{font-size:10.5px}.metric strong{font-size:14px}
 .tip{font-size:10px}
}
@media(min-width:560px){
 .head{display:flex;align-items:center;gap:15px}
 header{display:contents}
 nav{order:1;min-width:260px;flex:1;max-width:345px;margin:0 auto}
 .right{order:2}
 .metric{flex:1}.day,.tip{font-size:11px}
}
@media(min-width:620px){
 .body:has(section+section){grid-template-columns:repeat(2,minmax(0,1fr))}
 .hero,.metrics{grid-column:1/-1}
 .hero:has(.composition){display:grid;grid-template-columns:1fr 1.1fr;align-items:center;gap:24px}
 .composition{margin-top:0}
 .metrics{padding:19px 22px}
 .model .line{font-size:12.5px}
 .chart{min-height:126px}
}
@media(prefers-reduced-motion:reduce){
 *,*:before,*:after{animation:none!important;transition:none!important}
}
`
