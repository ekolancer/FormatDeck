import {Hero} from './Hero'
import {ProductShowcase,ToolCatalog,WorkflowSection} from './LandingSections'

export default function Landing({catalog}:{catalog:boolean}){
  return <>
    <main className="landing-main">
      {catalog?<ToolCatalog/>:<>
        <Hero/>
        <ProductShowcase/>
        <WorkflowSection/>
      </>}
    </main>
    <footer className="landing-footer"><a href="#" className="landing-brand">FormatDeck</a><p>Input diproses di browser Anda.</p><button onClick={()=>scrollTo(0,0)}>Kembali ke atas</button></footer>
  </>
}
