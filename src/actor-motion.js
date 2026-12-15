// Shared presentation helpers for local operators; can be reused by a future remote snapshot renderer.
export function smoothTurn(from,to,dt){const delta=Math.atan2(Math.sin(to-from),Math.cos(to-from));return from+delta*(1-Math.exp(-12*Math.max(0,dt)));}
export function locomotion(speed,aiming){if(speed<.25)return {clip:'Idle_Gun',rate:1};if(speed<2.6)return {clip:'Walk',rate:Math.max(.45,Math.min(1.35,speed/1.8))};return {clip:aiming?'Run_Shoot':'Run',rate:Math.max(.65,Math.min(1.4,speed/4.8))};}
