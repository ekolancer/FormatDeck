export function formatTextDiff(input:string):string{
  const parts=input.split(/^=====$/m)
  if(parts.length!==2)throw Error('Pisahkan dua teks dengan satu baris =====')
  const [left,right]=parts.map(value=>value.replace(/^\n|\n$/g,''))
  return compareText(left,right)
}

export function compareText(before:string,after:string):string{
  const left=before.split('\n'),right=after.split('\n')
  if((left.length+1)*(right.length+1)>4e6)throw Error('Teks terlalu panjang')
  const width=right.length+1,lcs=new Uint32Array((left.length+1)*width)
  for(let i=left.length-1;i>=0;i--)for(let j=right.length-1;j>=0;j--){
    const index=i*width+j
    lcs[index]=left[i]===right[j]?lcs[index+width+1]+1:Math.max(lcs[index+width],lcs[index+1])
  }
  const output:string[]=[]
  let i=0,j=0
  while(i<left.length||j<right.length){
    if(i<left.length&&left[i]===right[j]){output.push('  '+left[i++]);j++}
    else if(j>=right.length||(i<left.length&&lcs[(i+1)*width+j]>=lcs[i*width+j+1]))output.push('- '+left[i++])
    else output.push('+ '+right[j++])
  }
  return output.join('\n')
}
