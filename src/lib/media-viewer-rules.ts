export const zoomScale = (value:number) => Math.max(1,Math.min(5,value));
export const adjacentMedia = (index:number,delta:number,total:number) => Math.max(0,Math.min(total-1,index+delta));
