import {useText} from './language'
import {Hero} from './Hero'
import {ProductShowcase,ToolCatalog,WorkflowSection} from './LandingSections'

export default function Landing({catalog}:{catalog:boolean}){
  const tr=useText()
  return <>
    <main className="landing-main">
      {catalog?<ToolCatalog/>:<>
        <Hero/>
        <ProductShowcase/>
        <WorkflowSection/>
      </>}
    </main>
    <footer className="landing-footer"><a href="#" className="landing-brand">FormatDeck</a><p>{tr('Input diproses di browser Anda.','Your browser processes the input.')}</p><button onClick={()=>scrollTo(0,0)}>{tr('Kembali ke atas','Back to top')}</button></footer>
  </>
}
