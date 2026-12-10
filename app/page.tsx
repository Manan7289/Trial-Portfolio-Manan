import Hero from '@/components/home/Hero';
import Flagship from '@/components/home/Flagship';
import SelectedWork from '@/components/home/SelectedWork';
import Building from '@/components/home/Building';
import About from '@/components/home/About';
import Contact from '@/components/home/Contact';

export default function Home() {
  return (
    <>
      <Hero />
      <Flagship />
      <SelectedWork />
      <Building />
      <About />
      <Contact />
    </>
  );
}
