export function staticPreviewMarkup(html:string):string{
  // Parse inertly so untrusted resources cannot load before the iframe's policy applies.
  const template=document.createElement('template')
  template.innerHTML=html
  for(const element of template.content.querySelectorAll('base,meta,link,iframe,frame,object,embed,portal,fencedframe,script,template,animate,animateMotion,animateTransform,set,discard'))element.remove()
  for(const link of template.content.querySelectorAll('a,area')){
    link.removeAttribute('href')
    link.removeAttribute('xlink:href')
  }
  return template.innerHTML
}

export function htmlPreviewDocument(html:string,allowScripts=false):string{
  const policy=[
    "default-src 'none'",
    allowScripts?"script-src 'unsafe-inline'":"script-src 'none'",
    "style-src 'unsafe-inline'",
    "img-src data: blob:",
    "font-src data:",
    "media-src data: blob:",
    "connect-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-src 'none'",
    "worker-src 'none'"
  ].join('; ')
  return '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+policy+'"><meta name="referrer" content="no-referrer"></head><body>'+html+'</body></html>'
}
