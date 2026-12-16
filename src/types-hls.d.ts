// La variante « light » de hls.js n'a pas de fichier de types : mêmes types que le paquet complet.
declare module "hls.js/light" {
  import Hls from "hls.js";
  export default Hls;
}
