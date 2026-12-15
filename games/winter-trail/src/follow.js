import {V,path,hill,smooth,clamp,sin,cos,camera,lamp} from './base.js'
import {height} from './world.js'

// Orbit about the upper body, allowing some space on the side of the trail.
// The short collision probes keep the camera in front of trees and walls.
export function follow(){
 let distance=3.63
 const occluders=[[lamp.x-.76,5.75,.28]]
 for(let i=0;i<6;i++)occluders.push([3.47+i*.015,5.15+i*3.74,.44])
 const cabins=[[-5.43,33,.25,5.75,5.86],[6.76,37.5,-.46,6.14,5.71],[-5.53,46,.26,6.37,5.45],[7.5,50,-.34,6.16,6.33],[-1.06,54.15,-.082,6.58,5.96]]
 function intersects(x,d,h){
  if(height(x,d)+.25>h)return true
  if(d<26&&Math.abs(x)>3.27)return true
  for(const [a,b,r] of occluders)if((x-a)**2+(d-b)**2<r*r)return true
  for(const [a,b,angle,w,l] of cabins){
   const u=(x-a)*cos(angle)+(d-b)*sin(angle)
   const v=(x-a)*sin(angle)-(d-b)*cos(angle)
   if(Math.abs(u)<w*.5+.52&&Math.abs(v)<l*.5+.62)return true
  }
  return false
 }
 return function update(d,offset,yaw,pitch,zoom,dt){
  const narrow=smooth(1.09,.45,camera.aspect)
  const target=V(path(d)+offset,hill(d)+1.44+.13*narrow,-d)
  const ahead=Math.atan2(path(d+5)-path(d-2),7)
  const side=(.105-.13*narrow)*(1-smooth(25,44,d))
  const az=yaw-ahead*.69+side+.407*narrow*(1-smooth(2.55,7.9,d))
  const incline=clamp(.104+pitch,-.105,1.04)
  const direction=V(sin(az)*cos(incline),sin(incline),cos(az)*cos(incline))
  const maxRadius=zoom*(1-.18*narrow)
  let free=maxRadius
  for(let r=.81;r<=maxRadius+.079;r+=.08){
   if(intersects(target.x+direction.x*r,d-direction.z*r,target.y+direction.y*r)){
    free=clamp(r-.16,1.12,maxRadius)
    break
   }
  }
  distance=Math.min(free,distance+(free-distance)*(1-Math.exp(-dt*5)))
  camera.position.copy(target).addScaledVector(direction,distance)
  const shift=side*smooth(1.74,3.55,distance)*Math.max(0,cos(yaw))
  target.x+=cos(az)*shift;target.z-=sin(az)*shift
  target.y-=.56*smooth(3.35,1.55,distance)
  camera.lookAt(target)
 }
}
