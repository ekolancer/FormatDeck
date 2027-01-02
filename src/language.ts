import {createContext,useContext} from 'react'
export type Language='id'|'en'
export const LanguageContext=createContext<Language>('id')
export function useLanguage(){return useContext(LanguageContext)}
export function useText(){
  const language=useContext(LanguageContext)
  return (id:string,en:string)=>language==='en'?en:id
}

const terms:Record<string,string>={
  Dokumen:'Documents',Jaringan:'Network','Karakter Tersembunyi':'Hidden Characters',
  'Kontras Warna':'Color Contrast',Pesan:'Message',Konversi:'Convert',Teks:'Text',
}
export function useTerm(){
  const language=useLanguage()
  return (text:string)=>language==='en'?(terms[text]??text.replace(' ke ',' to ')):text
}
