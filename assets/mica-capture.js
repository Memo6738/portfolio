// Seules les données du canal micro sont transmises au moteur local.
// La sortie du processeur reste silencieuse pour éviter tout retour dans les enceintes.
class MicaCapture extends AudioWorkletProcessor {
  constructor(){
    super();
    this.samples=new Float32Array(Math.round(sampleRate*.08));
    this.cursor=0;
  }
  process(inputs){
    const channel=inputs[0]?.[0];
    if(channel)for(const sample of channel){
      this.samples[this.cursor++]=sample;
      if(this.cursor===this.samples.length){
        this.port.postMessage(this.samples);
        this.cursor=0;
      }
    }
    return true;
  }
}
registerProcessor('mica-capture',MicaCapture);
