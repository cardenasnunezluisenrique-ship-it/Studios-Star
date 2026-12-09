import {
  DEFAULT_ANIMATION,
  DEFAULT_PHOTO_EDITS,
  DEFAULT_VIDEO_EDITS,
} from './presets';
import {
  EXCLUSIVE_ELITE_TEMPLATES,
  EXCLUSIVE_PRO_TEMPLATES,
  EXCLUSIVE_TEMPLATES,
} from './exclusiveTemplates';
import { isTemplateFreeInBasico } from './plans';
import {
  BorderDecorationId,
  DividerDecorationId,
  FontFamilyId,
  InteractiveButtonKind,
  KeepsakePresetId,
  LetterData,
  LetterTemplate,
  MelodyId,
  PaperTextureId,
  PaperThemeId,
  SealColorId,
  SealEmblemId,
} from '../types/letter';

export {
  EXCLUSIVE_ELITE_TEMPLATES,
  EXCLUSIVE_PRO_TEMPLATES,
  EXCLUSIVE_TEMPLATES,
};

interface CategoryBlueprint {
  category: string;
  tone: string;
  recipients: string[];
  senders: string[];
  cities: string[];
  salutations: string[];
  openings: string[];
  middles: string[];
  closings: string[];
  farewells: string[];
  postscripts: string[];
  secretLabels: string[];
  secretContents: string[];
  buttonConfigs: {
    kind: InteractiveButtonKind;
    label: string;
    secondaryLabel?: string;
    revealText: string;
  }[];
  styles: {
    paperTheme: PaperThemeId;
    paperTexture: PaperTextureId;
    borderDecoration: BorderDecorationId;
    dividerDecoration: DividerDecorationId;
    fontFamily: FontFamilyId;
    sealColor: SealColorId;
    sealEmblem: SealEmblemId;
    melody: MelodyId;
    keepsakePreset: KeepsakePresetId;
    keepsakeCaption: string;
  }[];
}

const BLUEPRINTS: CategoryBlueprint[] = [
  {
    category: 'Amor y Romance',
    tone: 'Íntima',
    recipients: ['Mi amor', 'Valeria', 'Lucía', 'Daniel', 'Mi persona favorita'],
    senders: ['Con todo mi amor', 'Mateo', 'Sofía', 'Quien siempre te elige', 'Tu cómplice'],
    cities: ['Madrid', 'París', 'Sevilla', 'Buenos Aires', 'Lisboa'],
    salutations: [
      'Mi amor,',
      'Para ti, que eres mi calma,',
      'Querida mitad de mis días,',
      'Desde el rincón más sincero,',
      'Amor de mis horas tranquilas,',
    ],
    openings: [
      'Hoy me detuve a pensar en la suerte inmensa de coincidir contigo en medio de tanto ruido cotidiano.',
      'No necesitaba esperar a ninguna fecha señalada para escribirte lo que provocas en mi vida cada mañana.',
      'Cuando miro hacia atrás y veo todo lo que hemos caminado, entiendo por qué cada desvío tenía sentido.',
      'Hay abrazos que ordenan el mundo entero en cinco segundos, y todos los míos llevan tu nombre.',
      'Quise poner por escrito lo que a veces la prisa diaria me impide decirte mirándote a los ojos.',
    ],
    middles: [
      'Me enamora la forma en que conviertes un martes cualquiera en un recuerdo inolvidable, con tus gestos pequeños y esa risa que desarma cualquier cansancio.',
      'Contigo aprendí que querer bien no es hacer promesas imposibles, sino cuidarnos en los detalles mínimos, en la paciencia y en el silencio compartido.',
      'A tu lado he descubierto una versión de mí más serena, más valiente y muchísimo más feliz de lo que nunca imaginé.',
      'Cada café por la mañana, cada mensaje inesperado y cada caminata sin rumbo contigo son mi verdadero hogar.',
      'Incluso en los días nublados, saber que estás al otro lado convierte cualquier incertidumbre en algo manejable.',
    ],
    closings: [
      'Prometo seguir eligiéndote con la misma ternura hoy, el mes que viene y en todos los capítulos que nos esperan.',
      'Guarda esta carta como prueba de que, pase el tiempo que pase, sigues siendo mi lugar favorito.',
      'Gracias por caminar conmigo, por escucharme sin prisa y por hacerme sentir tan afortunado.',
      'Que nunca nos falten motivos para brindar, viajar y seguir inventando planes juntos.',
      'Te quiero más allá de lo que cabe en estas líneas, pero aquí queda un pedazo de ello.',
    ],
    farewells: [
      'Siempre tuyo,',
      'Con todo mi corazón,',
      'Tuya hoy y siempre,',
      'Un beso infinito,',
      'Con amor sereno,',
    ],
    postscripts: [
      'P.D. Abre la nota secreta: hay una sorpresa esperándote.',
      'P.D. Canjea el vale interactivo cuando quieras escaparnos.',
      'P.D. Hoy me debes un abrazo largo al vernos.',
      'P.D. Guarda esta fecha, porque pienso celebrarla contigo.',
      'P.D. Escucha la melodía mientras relees el segundo párrafo.',
    ],
    secretLabels: ['Nuestro próximo plan', 'Lo que más amo de ti', 'Promesa guardada'],
    secretContents: [
      'Tengo reservado el viernes por la noche solo para nosotros dos, sin teléfonos ni reloj.',
      'Amo cómo te brillan los ojos cuando hablas de lo que te apasiona.',
      'Prometo que nuestro próximo viaje será frente al mar, tal como soñamos.',
    ],
    buttonConfigs: [
      {
        kind: 'voucher',
        label: 'Canjear vale romántico',
        secondaryLabel: 'Vale por una escapada sorpresa',
        revealText: 'Vale sellado: prepara tu maleta ligera para este fin de semana.',
      },
      {
        kind: 'hug_counter',
        label: 'Mandar un beso de vuelta',
        revealText: 'Besos guardados en esta carta',
      },
    ],
    styles: [
      {
        paperTheme: 'algodon',
        paperTexture: 'algodon',
        borderDecoration: 'botanico',
        dividerDecoration: 'corazon',
        fontFamily: 'cormorant',
        sealColor: 'carmesi',
        sealEmblem: 'heart',
        melody: 'nocturne',
        keepsakePreset: 'coastal',
        keepsakeCaption: 'Nuestro atardecer favorito.',
      },
      {
        paperTheme: 'marfil',
        paperTexture: 'liso',
        borderDecoration: 'filigrana',
        dividerDecoration: 'flores',
        fontFamily: 'greatvibes',
        sealColor: 'ciruela',
        sealEmblem: 'heart',
        melody: 'waltz',
        keepsakePreset: 'botanical',
        keepsakeCaption: 'Flores guardadas para ti.',
      },
      {
        paperTheme: 'lavanda_alba',
        paperTexture: 'lino',
        borderDecoration: 'medallon_real',
        dividerDecoration: 'laurel',
        fontFamily: 'cormorant',
        sealColor: 'perla',
        sealEmblem: 'rose',
        melody: 'nocturne',
        keepsakePreset: 'cafe_paris',
        keepsakeCaption: 'Una tarde eterna en París.',
      },
    ],
  },
  {
    category: 'Aniversario',
    tone: 'Celebración',
    recipients: ['Mi compañera de vida', 'Mi amor', 'Laura y Carlos', 'Amor mío', 'Mi compañero'],
    senders: ['Con toda mi gratitud', 'Tu pareja', 'Siempre contigo', 'Elena', 'Marcos'],
    cities: ['Barcelona', 'Bogotá', 'Florencia', 'Valparaíso', 'Valencia'],
    salutations: [
      'Feliz aniversario, amor:',
      'Un año más a tu lado,',
      'Celebrando nuestra historia,',
      'Para ti, en nuestro día:',
      'Otro capítulo juntos,',
    ],
    openings: [
      'Parece mentira lo rápido que han volado los meses desde aquel primer día en que todo empezó sin darnos cuenta.',
      'Hoy celebramos no solo el tiempo que marca el calendario, sino la vida entera que hemos tejido en cada conversación.',
      'Cumplimos un año más de complicidad, de aprendizajes compartidos y de risas en medio de la madrugada.',
      'Al mirar nuestras fotos antiguas sonrío al ver todo lo que hemos crecido juntos sin soltarnos la mano.',
      'Esta carta es un brindis por todo lo vivido hasta hoy y por los sueños que aún nos falta estrenar.',
    ],
    middles: [
      'Hemos pasado días luminosos y también momentos de prueba, y en ambos comprobé que no hay mejor equipo que el nuestro.',
      'Gracias por seguir mirándome con curiosidad y cariño, como si aún tuviéramos mil historias nuevas por descubrir.',
      'Lo mejor de este aniversario es saber que lo que construimos se sostiene sobre respeto, humor y muchísimo amor.',
      'Cada año contigo me confirma que elegirte fue la decisión más luminosa de mi vida.',
      'No cambiaría ni una sola página de nuestra historia, porque cada una nos trajo exactamente hasta aquí.',
    ],
    closings: [
      'Brindo por otros diez, veinte y cincuenta años de aventuras compartidas y tardes tranquilas.',
      'Que la vida nos siga encontrando juntos, celebrando lo grande y cuidando lo pequeño.',
      'Feliz aniversario, gracias por ser mi refugio y mi impulso al mismo tiempo.',
      'Hoy nos toca festejar como merecemos: sin prisa y con música de fondo.',
      'Te volvería a elegir en cada vida y en cada ciudad del mundo.',
    ],
    farewells: [
      'Feliz aniversario,',
      'Por muchos años más,',
      'Con amor eterno,',
      'Siempre de tu mano,',
      'Brindando por nosotros,',
    ],
    postscripts: [
      'P.D. Pulsa el botón de celebración para abrir tu regalo.',
      'P.D. En la nota secreta está la hora de nuestra cena.',
      'P.D. Gracias por cada día de este año inolvidable.',
      'P.D. Revisa el recuerdo adjunto al final de la página.',
      'P.D. Responde a la pregunta interactiva al pie.',
    ],
    secretLabels: ['Brindis de aniversario', 'Recuerdo del primer día', 'Sorpresa de esta noche'],
    secretContents: [
      'A las 21:00 h te paso a buscar; ponte algo cómodo y con ganas de brindar.',
      'Todavía recuerdo exactamente qué llevabas puesto la primera vez que nos vimos.',
      'El regalo principal no cabe en un sobre: es un viaje juntos en primavera.',
    ],
    buttonConfigs: [
      {
        kind: 'celebration',
        label: 'Lanzar brindis de aniversario',
        revealText: '¡Feliz aniversario! Por todos los capítulos que aún nos quedan.',
      },
      {
        kind: 'question',
        label: '¡Sí, brindemos esta noche!',
        secondaryLabel: 'Por supuesto que sí',
        revealText: '¿Celebramos hoy nuestro aniversario con música y cena especial?',
      },
    ],
    styles: [
      {
        paperTheme: 'prusia',
        paperTexture: 'algodon',
        borderDecoration: 'celeste',
        dividerDecoration: 'estrellas',
        fontFamily: 'playfair',
        sealColor: 'bronce',
        sealEmblem: 'star',
        melody: 'waltz',
        keepsakePreset: 'nocturne',
        keepsakeCaption: 'El cielo de nuestro aniversario.',
      },
      {
        paperTheme: 'algodon',
        paperTexture: 'liso',
        borderDecoration: 'clasico',
        dividerDecoration: 'corazon',
        fontFamily: 'fraunces',
        sealColor: 'carmesi',
        sealEmblem: 'monogram',
        melody: 'dawn',
        keepsakePreset: 'coastal',
        keepsakeCaption: 'Nuestro lugar de celebración.',
      },
      {
        paperTheme: 'esmeralda_noche',
        paperTexture: 'lino',
        borderDecoration: 'art_deco',
        dividerDecoration: 'sol_luna',
        fontFamily: 'cinzel',
        sealColor: 'oro',
        sealEmblem: 'infinity',
        melody: 'waltz',
        keepsakePreset: 'vinyl_golden',
        keepsakeCaption: 'Nuestra música en una noche de gala.',
      },
    ],
  },
  {
    category: 'Amistad',
    tone: 'Cercana',
    recipients: ['Querida amiga', 'Mejor amigo', 'Camila', 'Andrés', 'Compañera de batallas'],
    senders: ['Tu amiga de siempre', 'Paula', 'Diego', 'Con todo mi aprecio', 'Tu cómplice'],
    cities: ['Ciudad de México', 'Montevideo', 'Medellín', 'Santiago', 'Lima'],
    salutations: [
      'Querida amiga,',
      '¡Hola, persona indispensable!',
      'Para ti, que siempre estás:',
      'Mi amigo del alma,',
      'A quien conoce todas mis versiones,',
    ],
    openings: [
      'A veces damos por sentado que los amigos saben cuánto significan, pero hoy quise decírtelo con todas las letras.',
      'No importa cuánto tiempo pase sin vernos: cuando nos juntamos parece que la charla se quedó en pausa ayer mismo.',
      'Estaba recordando algunas de nuestras anécdotas más absurdas y no pude evitar sonreír frente a la pantalla.',
      'Tener una amistad como la nuestra es uno de los privilegios más reales que se pueden tener en la vida.',
      'Esta carta no es por ningún motivo urgente; es simplemente para celebrar la suerte de tenerte en mi bando.',
    ],
    middles: [
      'Gracias por las risas hasta que duelen las mejillas, pero sobre todo por las conversaciones honestas cuando todo se complica.',
      'Admiro muchísimo tu fuerza, tu lealtad y esa capacidad tuya de decir la verdad con cariño y sin rodeos.',
      'Has estado en mis mejores celebraciones y también cuando tocó recoger los pedazos y empezar de nuevo.',
      'Pocas personas conocen tan bien mis manías y aun así eligen quedarse cerca con una sonrisa.',
      'Si hoy soy un poco más sabio o más valiente, una buena parte se la debo a tus consejos de medianoche.',
    ],
    closings: [
      'Prometo que no dejaremos pasar más semanas sin organizar ese café interminable que nos debemos.',
      'Cuenta conmigo hoy y siempre, para los planes improvisados y para las llamadas a deshora.',
      'Brindo por nuestra amistad a prueba de distancias, cambios y calendarios apretados.',
      'Que la vida te devuelva multiplicada toda la luz que regalas a quienes te rodeamos.',
      'Nos vemos muy pronto para ponernos al día como se debe.',
    ],
    farewells: [
      'Un abrazo enorme,',
      'Con el cariño de siempre,',
      'Tu amiga incondicional,',
      'Siempre en tu equipo,',
      'Nos vemos pronto,',
    ],
    postscripts: [
      'P.D. Revisa el vale de café en el botón interactivo.',
      'P.D. Cuando leas la nota secreta te vas a reír.',
      'P.D. Responde a la invitación al pie de la carta.',
      'P.D. Nunca cambies esa forma tan auténtica de ser.',
      'P.D. Mándame mensaje apenas termines de leerla.',
    ],
    secretLabels: ['Nuestro código secreto', 'Próxima merienda', 'Confesión de amistad'],
    secretContents: [
      'Nadie más entendería el chiste de aquella tarde, y eso me encanta.',
      'La próxima ronda de café y pastel corre íntegramente por mi cuenta.',
      'Eres de las pocas personas con las que puedo quedarme en silencio sin incomodidad.',
    ],
    buttonConfigs: [
      {
        kind: 'voucher',
        label: 'Canjear vale de café y charla',
        secondaryLabel: 'Vale por una tarde sin prisas',
        revealText: 'Vale válido cualquier día de la semana. ¡Avísame y nos vemos!',
      },
      {
        kind: 'celebration',
        label: 'Brindar por nuestra amistad',
        revealText: '¡Salud por los amigos que se vuelven familia!',
      },
    ],
    styles: [
      {
        paperTheme: 'marfil',
        paperTexture: 'rayado',
        borderDecoration: 'postal',
        dividerDecoration: 'flores',
        fontFamily: 'caveat',
        sealColor: 'bosque',
        sealEmblem: 'leaf',
        melody: 'dawn',
        keepsakePreset: 'botanical',
        keepsakeCaption: 'Para una amistad que siempre florece.',
      },
      {
        paperTheme: 'algodon',
        paperTexture: 'algodon',
        borderDecoration: 'clasico',
        dividerDecoration: 'linea',
        fontFamily: 'lora',
        sealColor: 'azul',
        sealEmblem: 'feather',
        melody: 'nocturne',
        keepsakePreset: 'coastal',
        keepsakeCaption: 'Tardes tranquilas compartidas.',
      },
      {
        paperTheme: 'terracota_siena',
        paperTexture: 'pergamino',
        borderDecoration: 'paspartu',
        dividerDecoration: 'laurel',
        fontFamily: 'fraunces',
        sealColor: 'terracota',
        sealEmblem: 'compass',
        melody: 'guitarra',
        keepsakePreset: 'cafe_paris',
        keepsakeCaption: 'El café pendiente que siempre vuelve.',
      },
    ],
  },
  {
    category: 'Gratitud',
    tone: 'Sincera',
    recipients: ['Estimada doctora', 'Querido profesor', 'Mamá', 'Papá', 'Querida Marta'],
    senders: ['Con profunda gratitud', 'Agradecido siempre', 'Tu alumno', 'Tu familia', 'Javier'],
    cities: ['Quito', 'Granada', 'San José', 'Bilbao', 'Guadalajara'],
    salutations: [
      'Con sincero agradecimiento,',
      'Querida persona generosa,',
      'Gracias de todo corazón,',
      'Estimado amigo,',
      'Para agradecerte como mereces,',
    ],
    openings: [
      'Hay gestos que parecen pequeños para quien los hace, pero transforman el rumbo entero de quien los recibe.',
      'Quise tomarme este momento para darte las gracias por escrito, porque un mensaje fugaz no alcanzaba a expresar tanto.',
      'Tu ayuda llegó justo en el instante en que más falta hacía una mano tendida y una palabra serena.',
      'Escribir estas líneas es mi manera humilde de reconocer todo el tiempo y el cariño que dedicaste sin pedir nada.',
      'A menudo recordamos con prisa lo pendiente y olvidamos agradecer lo esencial; hoy quiero empezar por ti.',
    ],
    middles: [
      'Tu paciencia, tu criterio y tu generosidad dejaron una huella profunda que llevaré conmigo muchos años.',
      'No solo resolviste un problema concreto: me devolviste la confianza y la calma cuando el camino parecía cuesta arriba.',
      'Es inspirador encontrarse con personas que actúan con tanta integridad y calidez humana en todo lo que hacen.',
      'Cada consejo tuyo, cada minuto que me regalaste y cada gesto de apoyo tuvieron un valor incalculable.',
      'Gracias por creer en mí incluso en los momentos en que ni yo mismo lograba ver con claridad.',
    ],
    closings: [
      'Deseo de corazón que recibas siempre la misma bondad que ofreces a los demás.',
      'Nunca olvidaré tu apoyo; aquí tienes una puerta abierta y un agradecimiento permanente.',
      'Gracias nuevamente por tu tiempo, tu escucha y tu enorme calidad humana.',
      'Guarda esta carta como pequeño recordatorio de lo valioso que fue tu gesto.',
      'Te envío mi respeto, mi admiración y un abrazo muy sincero.',
    ],
    farewells: [
      'Agradecido siempre,',
      'Con respeto y cariño,',
      'Mil gracias,',
      'Con enorme estima,',
      'Sinceramente,',
    ],
    postscripts: [
      'P.D. Abre la nota secreta con un detalle adicional.',
      'P.D. Gracias por marcar la diferencia.',
      'P.D. Espero poder devolverte pronto este gran gesto.',
      'P.D. Si pulsas el sello final queda guardada tu lectura.',
      'P.D. Te deseo una semana llena de calma.',
    ],
    secretLabels: ['Lo que nunca olvidaré', 'Un deseo para ti', 'Nota personal'],
    secretContents: [
      'Aquel consejo que me diste me acompañó durante todo el proceso y fue decisivo.',
      'Ojalá la vida te multiplique en alegrías cada gesto generoso que tienes.',
      'Cuando necesites una mano, recuerda que siempre podrás contar conmigo.',
    ],
    buttonConfigs: [
      {
        kind: 'hug_counter',
        label: 'Agradecimiento recibido',
        revealText: 'Muestras de gratitud guardadas',
      },
      {
        kind: 'celebration',
        label: 'Celebrar tu generosidad',
        revealText: 'Personas como tú hacen el mundo mucho mejor.',
      },
    ],
    styles: [
      {
        paperTheme: 'marfil',
        paperTexture: 'algodon',
        borderDecoration: 'botanico',
        dividerDecoration: 'pluma',
        fontFamily: 'lora',
        sealColor: 'bosque',
        sealEmblem: 'leaf',
        melody: 'dawn',
        keepsakePreset: 'botanical',
        keepsakeCaption: 'Un detalle sencillo para decir gracias.',
      },
      {
        paperTheme: 'algodon',
        paperTexture: 'liso',
        borderDecoration: 'clasico',
        dividerDecoration: 'linea',
        fontFamily: 'cormorant',
        sealColor: 'azul',
        sealEmblem: 'feather',
        melody: 'nocturne',
        keepsakePreset: 'none',
        keepsakeCaption: '',
      },
    ],
  },
  {
    category: 'Disculpa y Reconciliación',
    tone: 'Humilde',
    recipients: ['Querida Ana', 'Perdóname', 'Amigo mío', 'Mi amor', 'Adrián'],
    senders: ['Con honestidad', 'Lo siento mucho', 'Clara', 'Gabriel', 'Desde el corazón'],
    cities: ['Toledo', 'Córdoba', 'Mendoza', 'Puebla', 'Arequipa'],
    salutations: [
      'Con el corazón en la mano,',
      'Necesitaba pedirte perdón:',
      'Querido amigo, escucha por favor:',
      'Escribo esto con total honestidad,',
      'Antes de que pase más tiempo:',
    ],
    openings: [
      'Me costó encontrar las palabras justas, pero el silencio entre nosotros pesa demasiado como para dejarlo crecer.',
      'No te escribo para buscar excusas ni justificar mi torpeza; te escribo para asumir con claridad lo que hice mal.',
      'He pensado mucho en nuestra última conversación y lamento profundamente haberte herido con mis palabras.',
      'Reconocer un error a tiempo requiere humildad, y tú mereces una disculpa tan sincera como nuestro vínculo.',
      'Ojalá pudiera retroceder un instante para haber escuchado con más calma antes de reaccionar.',
    ],
    middles: [
      'Entiendo perfectamente por qué te sentiste molesto y respeto el tiempo que necesites para procesar lo ocurrido.',
      'Valorar lo que tenemos significa también cuidar cómo nos hablamos incluso cuando hay tensión o cansancio.',
      'No quiero que un mal momento borre todo lo bueno que hemos construido con tanto cariño durante tanto tiempo.',
      'Estoy comprometido a aprender de esto, a escuchar mejor y a no repetir el mismo tropiezo.',
      'Tu bienestar importa muchísimo más que tener la razón en una discusión pasajera.',
    ],
    closings: [
      'Cuando estés listo para hablar, aquí estaré sin reproches y con toda la disposición de empezar de nuevo.',
      'Si aceptas estas disculpas, me encantaría invitarte a conversar con calma frente a un café.',
      'Pase lo que pase, agradezco que me hayas enseñado tanto y te pido perdón nuevamente de corazón.',
      'Ojalá podamos pasar página y cuidar mejor este vínculo que tanto aprecio.',
      'Quedo atento a ti, respetando tu ritmo y tu espacio.',
    ],
    farewells: [
      'Lo siento de verdad,',
      'Con total sinceridad,',
      'Esperando tu respuesta,',
      'Con humildad y afecto,',
      'Un abrazo respetuoso,',
    ],
    postscripts: [
      'P.D. No hay prisa; tómate el tiempo que necesites.',
      'P.D. Mi intención nunca fue hacerte daño.',
      'P.D. Si quieres hablar hoy, responde al pie de la carta.',
      'P.D. Revisa la nota secreta solo cuando estés listo.',
      'P.D. Gracias por leer estas líneas hasta el final.',
    ],
    secretLabels: ['Mi compromiso contigo', 'Si decides hablar', 'Pensamiento honesto'],
    secretContents: [
      'Me comprometo a escucharte sin interrumpir y sin ponerme a la defensiva.',
      'Invito yo el café en nuestro sitio tranquilo de siempre, el día que tú elijas.',
      'Te valoro demasiado como para dejar que el orgullo nos separe.',
    ],
    buttonConfigs: [
      {
        kind: 'question',
        label: 'Hablemos con calma pronto',
        secondaryLabel: 'Acepto conversar contigo',
        revealText: '¿Nos damos la oportunidad de hablar con tranquilidad esta semana?',
      },
    ],
    styles: [
      {
        paperTheme: 'algodon',
        paperTexture: 'algodon',
        borderDecoration: 'minimal',
        dividerDecoration: 'linea',
        fontFamily: 'lora',
        sealColor: 'azul',
        sealEmblem: 'feather',
        melody: 'nocturne',
        keepsakePreset: 'botanical',
        keepsakeCaption: 'Tiempo y calma para sanar.',
      },
      {
        paperTheme: 'marfil',
        paperTexture: 'liso',
        borderDecoration: 'clasico',
        dividerDecoration: 'pluma',
        fontFamily: 'cormorant',
        sealColor: 'bronce',
        sealEmblem: 'leaf',
        melody: 'waltz',
        keepsakePreset: 'none',
        keepsakeCaption: '',
      },
    ],
  },
  {
    category: 'Cumpleaños',
    tone: 'Festiva',
    recipients: ['Feliz cumpleaños', 'Querido cumpleañero', 'Valentina', 'Mateo', 'Estrella del día'],
    senders: ['Quien te celebra hoy', 'Tu familia', 'Tus amigos', 'Con toda la alegría', 'Lucía'],
    cities: ['Málaga', 'Caracas', 'Rosario', 'Palma', 'Oaxaca'],
    salutations: [
      '¡Muy feliz cumpleaños!',
      'Hoy celebramos tu vida,',
      'Un año más de luz,',
      '¡Que comience tu mejor año!',
      'Para la persona que cumple años hoy:',
    ],
    openings: [
      'Hoy el calendario marca una de mis fechas favoritas del año: el día en que el mundo ganó tu alegría.',
      'Cumplir años no es sumar números, sino celebrar todo lo vivido, lo aprendido y lo mucho que aún te falta brillar.',
      'Quise enviarte algo distinto a un mensaje rápido en el teléfono: una carta que puedas abrir y guardar para siempre.',
      'Que este nuevo giro alrededor del sol te encuentre rodeado de personas que te quieran bonito y sin condiciones.',
      'Hoy es tu día para pedir deseos grandes, reír fuerte y dejarte querer por todos los que te admiramos.',
    ],
    middles: [
      'Deseo que estos próximos doce meses te traigan proyectos emocionantes, tardes tranquilas y viajes inolvidables.',
      'Gracias por ser esa presencia luminosa que contagia entusiasmo y buen humor allá donde vas.',
      'Cada año te sienta mejor: con más sabiduría, más calma y esa misma chispa inconfundible en la mirada.',
      'Que nunca te falten motivos para celebrar los logros grandes y también las pequeñas alegrías de cada martes.',
      'Mereces un cumpleaños lleno de música, buena comida, sorpresas lindas y abrazos interminables.',
    ],
    closings: [
      '¡Feliz vuelta al sol! Que todos los deseos que pidas hoy al soplar las velas encuentren su camino.',
      'Brindamos por tu salud, tu alegría y tus sueños más atrevidos.',
      'Disfruta muchísimo tu día, hoy y todo el año que comienza.',
      'Aquí estaremos para celebrar cada paso nuevo que des en esta etapa.',
      'Un abrazo gigantesco de cumpleaños desde el otro lado de este sobre.',
    ],
    farewells: [
      '¡Feliz cumpleaños!',
      'Celebrándote siempre,',
      'Con toda la alegría,',
      'Un abrazo de fiesta,',
      '¡Por un año increíble!',
    ],
    postscripts: [
      'P.D. ¡Pulsa el botón de celebración para lanzar pétalos!',
      'P.D. Tu regalo virtual te espera en el vale interactivo.',
      'P.D. Abre la nota secreta antes de apagar las velas.',
      'P.D. Hoy está prohibido preocuparse por nada.',
      'P.D. Guarda esta carta para leerla el año próximo.',
    ],
    secretLabels: ['Deseo secreto para ti', 'Tu regalo de cumpleaños', 'Brindis especial'],
    secretContents: [
      'Pide un deseo en silencio antes de terminar de leer esta tarjeta.',
      'Te espera una invitación sorpresa para celebrar este fin de semana.',
      'Eres una de las mejores cosas que nos ha pasado este año.',
    ],
    buttonConfigs: [
      {
        kind: 'celebration',
        label: '¡Celebrar tu cumpleaños!',
        revealText: '¡Feliz cumpleaños! Que este nuevo año supere todas tus expectativas.',
      },
      {
        kind: 'voucher',
        label: 'Abrir vale de cumpleaños',
        secondaryLabel: 'Vale por una celebración sorpresa',
        revealText: 'Vale activado: tú eliges el restaurante o el plan favorito.',
      },
    ],
    styles: [
      {
        paperTheme: 'algodon',
        paperTexture: 'algodon',
        borderDecoration: 'filigrana',
        dividerDecoration: 'estrellas',
        fontFamily: 'dancing',
        sealColor: 'carmesi',
        sealEmblem: 'star',
        melody: 'dawn',
        keepsakePreset: 'coastal',
        keepsakeCaption: '¡Por un año luminoso!',
      },
      {
        paperTheme: 'prusia',
        paperTexture: 'liso',
        borderDecoration: 'celeste',
        dividerDecoration: 'flores',
        fontFamily: 'playfair',
        sealColor: 'bronce',
        sealEmblem: 'moon',
        melody: 'waltz',
        keepsakePreset: 'nocturne',
        keepsakeCaption: 'Pide un deseo bajo estas estrellas.',
      },
      {
        paperTheme: 'terracota_siena',
        paperTexture: 'lino',
        borderDecoration: 'art_deco',
        dividerDecoration: 'sol_luna',
        fontFamily: 'playfair',
        sealColor: 'oro',
        sealEmblem: 'butterfly',
        melody: 'dawn',
        keepsakePreset: 'vinyl_golden',
        keepsakeCaption: 'Que suene la mejor banda sonora este año.',
      },
    ],
  },
  {
    category: 'Invitaciones',
    tone: 'Elegante',
    recipients: ['Estimado invitado', 'Queridos amigos', 'Alejandro', 'Familia y amigos', 'Invitada de honor'],
    senders: ['Los anfitriones', 'Clara y Tomás', 'Con ilusión', 'Tu anfitrión', 'Equipo organizador'],
    cities: ['Madrid', 'Buenos Aires', 'Cartagena', 'Valencia', 'Mérida'],
    salutations: [
      'Tiene usted una cita especial:',
      'Nos encantaría contar contigo:',
      'Estimado amigo,',
      'Estás cordialmente invitado:',
      'Reserva esta fecha con nosotros:',
    ],
    openings: [
      'Queremos reunir a nuestras personas favoritas en una velada pensada para disfrutar sin prisas y celebrar lo que importa.',
      'No sería lo mismo organizar este encuentro sin tu presencia, tus historias y tu compañía en la mesa.',
      'Hemos preparado una noche especial con música, buena conversación y detalles cuidados con muchísimo cariño.',
      'Esta carta sirve como pase oficial para una reunión íntima donde el único requisito es venir con ganas de disfrutar.',
      'Queremos abrir las puertas de nuestra casa para brindar juntos por una ocasión que merece recordarse.',
    ],
    middles: [
      'La cita será un espacio tranquilo para reencontrarnos, ponernos al día y crear recuerdos nuevos alrededor de la mesa.',
      'Habrá cena compartida, música suave y un rincón especial preparado para celebrar este capítulo tan esperado.',
      'Solo tienes que traer tu sonrisa y tu abrigo; de todo lo demás nos encargamos nosotros con alegría.',
      'Cada invitado fue elegido porque forma parte esencial de nuestra historia durante este año.',
      'Agradeceremos muchísimo que confirmes tu asistencia usando los botones interactivos al final de la invitación.',
    ],
    closings: [
      'Esperamos verte llegar con tiempo para recibirte como mereces.',
      '¡Confirma tu lugar y prepárate para una noche verdaderamente especial!',
      'Nos hará inmensamente felices compartir esta velada contigo.',
      'Apunta la dirección en la nota secreta y nos vemos muy pronto.',
      'Será un honor contar contigo en esta celebración.',
    ],
    farewells: [
      'Te esperamos con ilusión,',
      'Cordialmente,',
      'Con alegría,',
      'Tus anfitriones,',
      '¡Nos vemos ahí!',
    ],
    postscripts: [
      'P.D. Revisa la dirección y la hora exacta en la nota secreta.',
      'P.D. Confirma tu asistencia con un clic más abajo.',
      'P.D. Puedes traer a alguien especial si lo deseas.',
      'P.D. Código de vestimenta: cómodo y elegante.',
      'P.D. Avísanos si tienes alguna preferencia alimentaria.',
    ],
    secretLabels: ['Coordenadas y horario', 'Código de acceso', 'Detalle de la velada'],
    secretContents: [
      'Sábado 12 de diciembre · 20:30 h · Jardín de los Laureles 42.',
      'Toca el timbre del patio interior; te recibiremos con copa de bienvenida.',
      'Habrá música acústica en vivo a partir de las diez de la noche.',
    ],
    buttonConfigs: [
      {
        kind: 'question',
        label: 'Confirmo mi asistencia',
        secondaryLabel: 'Ahí estaré sin falta',
        revealText: '¿Nos acompañas en esta velada especial?',
      },
      {
        kind: 'celebration',
        label: '¡Nos vemos en la fiesta!',
        revealText: '¡Qué alegría! Tu lugar en la mesa ya está reservado.',
      },
    ],
    styles: [
      {
        paperTheme: 'prusia',
        paperTexture: 'algodon',
        borderDecoration: 'celeste',
        dividerDecoration: 'estrellas',
        fontFamily: 'cinzel',
        sealColor: 'bronce',
        sealEmblem: 'star',
        melody: 'waltz',
        keepsakePreset: 'nocturne',
        keepsakeCaption: 'Una noche bajo las estrellas.',
      },
      {
        paperTheme: 'algodon',
        paperTexture: 'liso',
        borderDecoration: 'clasico',
        dividerDecoration: 'linea',
        fontFamily: 'playfair',
        sealColor: 'carmesi',
        sealEmblem: 'monogram',
        melody: 'nocturne',
        keepsakePreset: 'botanical',
        keepsakeCaption: 'Invitación formal de estudio.',
      },
    ],
  },
  {
    category: 'Despedida y Distancia',
    tone: 'Nostálgica',
    recipients: ['Hasta pronto', 'Mi viajero', 'Querida hermana', 'Al otro lado del mapa', 'Amigo querido'],
    senders: ['Esperándote aquí', 'Con el corazón cerca', 'Desde casa', 'Tu amiga', 'Mateo'],
    cities: ['Aeropuerto', 'Lisboa', 'Buenos Aires', 'Madrid', 'Santiago'],
    salutations: [
      'Buen viaje, persona querida:',
      'Aunque nos separen kilómetros,',
      'Para que leas durante el vuelo:',
      'Hasta nuestro próximo abrazo,',
      'Con la maleta llena de recuerdos:',
    ],
    openings: [
      'Las despedidas siempre tienen un nudo raro entre la alegría de verte crecer y la nostalgia de no tenerte cerca.',
      'Escribo esta carta para que te acompañe durante el camino, como una ventana abierta hacia quienes te queremos aquí.',
      'Cambian las ciudades y los husos horarios, pero hay vínculos que no entienden de mapas ni fronteras.',
      'Me queda el consuelo enorme de saber que vas hacia algo hermoso, lleno de oportunidades nuevas para ti.',
      'Antes de que subas al avión, quería dejarte unas líneas que puedas releer cada vez que extrañes casa.',
    ],
    middles: [
      'Lleva contigo todo lo aprendido aquí, pero no tengas miedo de reinventarte y sorprenderte con tu nuevo destino.',
      'Cuando los primeros días parezcan extraños o silenciosos, recuerda que aquí siempre hay una mesa puesta para ti.',
      'La distancia solo cambia la frecuencia con la que nos vemos, nunca la profundidad con la que nos queremos.',
      'Prometo mantenerte al tanto de cada noticia cotidiana para que sientas que sigues caminando a nuestro lado.',
      'Cada ciudad nueva te espera con calles por descubrir, y nosotros celebraremos cada conquista tuya desde lejos.',
    ],
    closings: [
      'Vuela alto, cuídate mucho y escríbenos apenas pongas un pie en tu nuevo hogar.',
      'Esto no es un adiós definitivo, sino un hasta pronto lleno de orgullo por ti.',
      'Miraremos la misma luna cada noche, aunque sea desde balcones distintos.',
      'Buen viento, buenas rutas y los mejores comienzos.',
      'Aquí te esperamos con los brazos abiertos para cuando decidas volver de visita.',
    ],
    farewells: [
      'Buen viaje siempre,',
      'A la distancia, muy cerca,',
      'Con todo mi orgullo,',
      'Hasta pronto,',
      'Un abrazo sin fronteras,',
    ],
    postscripts: [
      'P.D. Abre la nota secreta solo cuando ya estés en tu nuevo lugar.',
      'P.D. Te mando un abrazo acumulable al pie.',
      'P.D. Avísame cuando aterrices.',
      'P.D. Esta carta viaja contigo siempre.',
      'P.D. La primera videollamada corre por mi cuenta.',
    ],
    secretLabels: ['Para tu primera noche lejos', 'Promesa de reencuentro', 'Recordatorio'],
    secretContents: [
      'Aunque hoy todo parezca nuevo, muy pronto esas calles también se sentirán tuyas.',
      'Ya empecé a ahorrar para ir a visitarte en cuanto te instales.',
      'No estás solo: solo estás a un mensaje de distancia.',
    ],
    buttonConfigs: [
      {
        kind: 'hug_counter',
        label: 'Enviar abrazo a la distancia',
        revealText: 'Abrazos cruzando kilómetros',
      },
    ],
    styles: [
      {
        paperTheme: 'marfil',
        paperTexture: 'algodon',
        borderDecoration: 'postal',
        dividerDecoration: 'pluma',
        fontFamily: 'typewriter',
        sealColor: 'azul',
        sealEmblem: 'feather',
        melody: 'waltz',
        keepsakePreset: 'coastal',
        keepsakeCaption: 'Horizontes que nos vuelven a unir.',
      },
      {
        paperTheme: 'prusia',
        paperTexture: 'liso',
        borderDecoration: 'celeste',
        dividerDecoration: 'estrellas',
        fontFamily: 'cormorant',
        sealColor: 'bronce',
        sealEmblem: 'moon',
        melody: 'nocturne',
        keepsakePreset: 'nocturne',
        keepsakeCaption: 'Bajo el mismo cielo.',
      },
    ],
  },
  {
    category: 'Motivación y Ánimo',
    tone: 'Luminosa',
    recipients: ['Para un día difícil', 'Valiente', 'Mi persona admirada', 'Tú puedes', 'Querido luchador'],
    senders: ['Alguien que cree en ti', 'Con admiración', 'Tu red de apoyo', 'Sofía', 'Siempre contigo'],
    cities: ['En cualquier lugar', 'Salamanca', 'Medellín', 'San Sebastián', 'Valdivia'],
    salutations: [
      'Respira hondo antes de leer:',
      'Para recordarte tu propia fuerza,',
      'Hoy quiero decirte algo importante:',
      'Cuando el día parezca cuesta arriba,',
      'A ti, que estás dando lo mejor:',
    ],
    openings: [
      'Sé que estos últimos días han pedido mucho de ti y que a veces el cansancio nubla todo lo que ya lograste.',
      'Escribo esta carta para hacer de espejo: quiero que veas por un instante la valentía con la que avanzas cada día.',
      'Nadie nos enseña a atravesar etapas inciertas sin dudas, pero tu constancia habla muchísimo más alto que tus miedos.',
      'Permítete ir paso a paso; no hace falta resolver el año entero antes de que termine la tarde.',
      'Incluso los procesos más lentos están echando raíces invisibles bajo tierra antes de dar fruto.',
    ],
    middles: [
      'Recuerda cuántas veces creíste que no ibas a poder con algo y terminaste superándolo con creces.',
      'Está bien descansar, pedir ayuda o cambiar de ritmo; cuidarte también forma parte de seguir adelante.',
      'Tus esfuerzos silenciosos tienen un valor enorme, aunque hoy parezca que nadie los está midiendo.',
      'Confío plenamente en tu criterio, en tu talento y en esa tenacidad serena que te caracteriza.',
      'Mañana será un lienzo nuevo, y hoy ya hiciste suficiente con mantenerte firme.',
    ],
    closings: [
      'Levanta la vista, tómate un respiro y recuerda que no caminas sin compañía.',
      'Estoy muy orgulloso de ti y de todo el camino que estás abriendo.',
      'Lo mejor está mucho más cerca de lo que parece hoy.',
      'Descansa esta noche con la certeza de que lo estás haciendo muy bien.',
      'Aquí estoy siempre que necesites recuperar el aliento.',
    ],
    farewells: [
      'Creyendo siempre en ti,',
      'Con toda mi confianza,',
      'Un abrazo fuerte,',
      'Paso a paso,',
      'Con admiración,',
    ],
    postscripts: [
      'P.D. Abre ambas notas para recargar energía.',
      'P.D. Tómate un vaso de agua y descansa cinco minutos.',
      'P.D. Pulsa el botón de ánimo siempre que lo necesites.',
      'P.D. Mañana lo veremos todo más claro.',
      'P.D. Tú puedes con esto y con mucho más.',
    ],
    secretLabels: ['Verdad que olvidas', 'Permiso del día'],
    secretContents: [
      'No tienes que ser perfecto para merecer paz y reconocimiento.',
      'Hoy tienes permiso oficial para soltar las exigencias innecesarias.',
    ],
    buttonConfigs: [
      {
        kind: 'celebration',
        label: 'Recibir impulso de ánimo',
        revealText: 'Ya superaste días difíciles antes. Este tampoco podrá contigo.',
      },
      {
        kind: 'hug_counter',
        label: 'Guardar dosis de calma',
        revealText: 'Dosis de calma acumuladas',
      },
    ],
    styles: [
      {
        paperTheme: 'algodon',
        paperTexture: 'cuadricula',
        borderDecoration: 'clasico',
        dividerDecoration: 'linea',
        fontFamily: 'fraunces',
        sealColor: 'bosque',
        sealEmblem: 'star',
        melody: 'dawn',
        keepsakePreset: 'botanical',
        keepsakeCaption: 'Crecer también lleva su tiempo.',
      },
      {
        paperTheme: 'obsidiana',
        paperTexture: 'algodon',
        borderDecoration: 'celeste',
        dividerDecoration: 'estrellas',
        fontFamily: 'jakarta',
        sealColor: 'bronce',
        sealEmblem: 'moon',
        melody: 'nocturne',
        keepsakePreset: 'nocturne',
        keepsakeCaption: 'Incluso de noche hay norte.',
      },
    ],
  },
  {
    category: 'Familia',
    tone: 'Hogareña',
    recipients: ['Querida mamá', 'Querido papá', 'Abuela', 'Hermano', 'Mi familia'],
    senders: ['Con todo mi cariño', 'Tu hijo', 'Tu hija', 'Con amor de casa', 'Tu nieto'],
    cities: ['Casa familiar', 'Zaragoza', 'Puebla', 'A Coruña', 'Cali'],
    salutations: [
      'Para quien siempre es hogar,',
      'Querida familia,',
      'Con todo mi amor de casa,',
      'Pensando hoy en ustedes,',
      'Gracias por nuestras raíces,',
    ],
    openings: [
      'A medida que pasa el tiempo comprendo todavía más el valor de todo lo que sembraron en mí desde pequeño.',
      'Hoy sentí ganas de escribirles una carta como las de antes, sin prisas y llena de gratitud por nuestra mesa.',
      'Aunque cada uno tenga sus ocupaciones diarias, siempre vuelvo mentalmente a nuestras tardes de fin de semana.',
      'Es un regalo inmenso pertenecer a una familia donde siempre hay un consejo honesto y un plato caliente.',
      'Quería decirles lo mucho que los quiero y lo presente que llevo todo lo que me han enseñado.',
    ],
    middles: [
      'Cada costumbre, cada receta compartida y cada historia de los abuelos sigue viva en mi manera de ver el mundo.',
      'Gracias por sostenerme cuando tropezaba y por celebrar mis pequeños triunfos como si fueran propios.',
      'No hace falta una ocasión especial para recordarles que son mi puerto seguro pase lo que pase.',
      'Valoro muchísimo el esfuerzo silencioso que siempre hicieron para que nunca nos faltara lo esencial.',
      'Prometo cuidar nuestros encuentros, llamar más seguido y no dejar que la rutina nos quite tiempo juntos.',
    ],
    closings: [
      'Les mando un abrazo enorme que llegue directo hasta la sala de casa.',
      'Este domingo nos vemos sin falta para almorzar juntos y reír un buen rato.',
      'Gracias por ser raíz y alas al mismo tiempo.',
      'Que nunca nos falte salud ni sobremesas largas.',
      'Los quiero más de lo que a veces sé demostrar.',
    ],
    farewells: [
      'Con amor de casa,',
      'Un abrazo enorme,',
      'Siempre suyo,',
      'Nos vemos el domingo,',
      'Con todo mi cariño,',
    ],
    postscripts: [
      'P.D. Revisa la foto recuerdo al final de la hoja.',
      'P.D. Llevo el postre la próxima vez que vaya.',
      'P.D. Abre la nota secreta con un mensaje de cariño.',
      'P.D. Sella tu lectura abajo para saber que la vieron.',
      'P.D. Un beso muy grande para todos.',
    ],
    secretLabels: ['Mensaje de casa', 'Plan del domingo'],
    secretContents: [
      'Guarden espacio para el postre, porque pienso llevar el favorito de todos.',
      'Gracias por haberme enseñado a querer con tanta nobleza.',
    ],
    buttonConfigs: [
      {
        kind: 'hug_counter',
        label: 'Enviar abrazo familiar',
        revealText: 'Abrazos de familia guardados',
      },
    ],
    styles: [
      {
        paperTheme: 'marfil',
        paperTexture: 'algodon',
        borderDecoration: 'botanico',
        dividerDecoration: 'flores',
        fontFamily: 'lora',
        sealColor: 'carmesi',
        sealEmblem: 'heart',
        melody: 'dawn',
        keepsakePreset: 'botanical',
        keepsakeCaption: 'Raíces que siempre permanecen.',
      },
      {
        paperTheme: 'algodon',
        paperTexture: 'rayado',
        borderDecoration: 'clasico',
        dividerDecoration: 'linea',
        fontFamily: 'dancing',
        sealColor: 'bronce',
        sealEmblem: 'leaf',
        melody: 'waltz',
        keepsakePreset: 'coastal',
        keepsakeCaption: 'Recuerdos compartidos.',
      },
    ],
  },
  {
    category: 'Cápsula del Tiempo',
    tone: 'Introspectiva',
    recipients: ['Yo del futuro', 'Quien abra esto mañana', 'Mi yo de dentro de un año', 'Desde hoy', 'Viajero del tiempo'],
    senders: ['Tu versión de hoy', 'Noviembre 2026', 'Con calma', 'Desde este presente', 'Tu memoria'],
    cities: ['En el presente', 'Mi escritorio', 'Tarde de lluvia', 'Madrugada serena', 'Hoy'],
    salutations: [
      'Hola, tú otra vez:',
      'Mensaje desde el pasado cercano:',
      'Para cuando abras este sobre:',
      'Querido yo del futuro:',
      'Detente un minuto antes de leer:',
    ],
    openings: [
      'Hoy decidí guardar este instante en papel digital para que recuerdes exactamente cómo se sentía estar aquí.',
      'No sé qué habrá cambiado cuando leas estas líneas, ni cuáles de tus preocupaciones de hoy ya quedaron atrás.',
      'Esta carta es una fotografía escrita de tus sueños actuales, tus miedos pequeños y tus ganas intactas.',
      'Ojalá estés leyendo esto con una sonrisa tranquila y una taza caliente entre las manos.',
      'Quise dejarte constancia de lo que hoy valoras, para que el ruido del futuro no te haga olvidarlo.',
    ],
    middles: [
      'Recuerda quiénes te apoyaron en esta etapa, qué libros te acompañaron y qué música te devolvía la calma.',
      'Si algunas cosas salieron distintas al plan original, confía en que también aprendiste algo imprescindible en el desvío.',
      'No te midas únicamente por lo que produces o tachas en una lista; mídete por cómo tratas a quienes amas y a ti mismo.',
      'Espero que hayas viajado un poco más, dicho que sí a lo que te ilusionaba y soltado lo que te pesaba.',
      'Conserva la curiosidad intacta y sigue haciéndote preguntas valientes aunque no tengas todas las respuestas.',
    ],
    closings: [
      'Sé amable con tu versión actual y agradece todo el camino recorrido hasta ese momento.',
      'Nos vemos en la próxima carta, ojalá con nuevos sueños cumplidos.',
      'Respira hondo, sonríe y sigue escribiendo una historia digna de ser recordada.',
      'Aquí queda guardado este presente como testigo.',
      'Cuídate mucho ahí adelante.',
    ],
    farewells: [
      'Desde este instante,',
      'Tu yo de ayer,',
      'Con fe en el camino,',
      'Hasta entonces,',
      'Guardado en el tiempo,',
    ],
    postscripts: [
      'P.D. Revisa las notas secretas para ver tus metas de hoy.',
      'P.D. ¿Se cumplió aquello que tanto deseabas?',
      'P.D. Llama hoy mismo a alguien que quieras.',
      'P.D. Escucha la melodía para viajar de regreso.',
      'P.D. No olvides descansar.',
    ],
    secretLabels: ['Meta principal', 'Recordatorio esencial'],
    secretContents: [
      'Cuidar tu salud mental y tu tiempo libre vale más que cualquier prisa.',
      'Recuerda agradecer lo que hoy ya es realidad y antes solo era deseo.',
    ],
    buttonConfigs: [
      {
        kind: 'celebration',
        label: 'Abrir cápsula del tiempo',
        revealText: 'Has llegado mucho más lejos de lo que imaginabas.',
      },
    ],
    styles: [
      {
        paperTheme: 'obsidiana',
        paperTexture: 'cuadricula',
        borderDecoration: 'celeste',
        dividerDecoration: 'estrellas',
        fontFamily: 'typewriter',
        sealColor: 'ciruela',
        sealEmblem: 'star',
        melody: 'nocturne',
        keepsakePreset: 'nocturne',
        keepsakeCaption: 'Coordenadas de este instante.',
      },
      {
        paperTheme: 'prusia',
        paperTexture: 'algodon',
        borderDecoration: 'clasico',
        dividerDecoration: 'pluma',
        fontFamily: 'cormorant',
        sealColor: 'bronce',
        sealEmblem: 'moon',
        melody: 'waltz',
        keepsakePreset: 'none',
        keepsakeCaption: '',
      },
    ],
  },
  {
    category: 'Poética y Nocturna',
    tone: 'Literaria',
    recipients: ['Lector nocturno', 'Bajo la luna', 'Alma despierta', 'Quien mira el cielo', 'Silencio compartido'],
    senders: ['Tinta de medianoche', 'Un observador', 'Desde la ventana', 'Palabra serena', 'Poética'],
    cities: ['Medianoche', 'Granada', 'Praga', 'Venecia', 'Luna creciente'],
    salutations: [
      'Bajo la quietud de esta hora,',
      'Cuando la ciudad por fin descansa,',
      'En tinta suave de madrugada,',
      'Para quien sabe leer entre silencios,',
      'Fragmento nocturno:',
    ],
    openings: [
      'A esta hora el mundo baja la voz y las palabras recuperan su peso antiguo, casi como si el papel respirara.',
      'La luz de la lámpara recorta el escritorio y vuelve evidente aquello que de día pasa inadvertido.',
      'Escribo como quien lanza un pequeño barco de papel en un estanque quieto, confiando en que llegue a tu orilla.',
      'Hay emociones que solo se dejan atrapar cuando la noche despeja las distracciones y queda lo verdadero.',
      'Cada letra aquí busca detener un relámpago de belleza cotidiana antes de que amanezca.',
    ],
    middles: [
      'Pienso en el sonido lejano de la lluvia sobre las tejas, en el aroma del té caliente y en los nombres que guardamos.',
      'Quizá escribir cartas sea la forma más delicada de vencer al olvido y decir: esto existió, esto importó.',
      'Entre el ruido veloz de la época, regalarse unos minutos de lectura lenta es un acto de pequeña rebeldía.',
      'Las constelaciones no cambian tan rápido como nuestras agendas; mirar arriba siempre devuelve la proporción justa.',
      'Que estas sílabas te encuentren en paz, como una canción tocada en voz baja en la habitación contigua.',
    ],
    closings: [
      'Cuando apagues la luz, guarda la calma de estas líneas bajo la almohada.',
      'Que la noche sea amable contigo y el alba llegue sin sobresaltos.',
      'Nos encontramos de nuevo en la próxima página en blanco.',
      'Buenas noches, lector querido.',
      'Que el silencio te abrace con ternura.',
    ],
    farewells: [
      'En voz baja,',
      'Hasta el alba,',
      'Desde la ventana,',
      'Tinta nocturna,',
      'Buenas noches,',
    ],
    postscripts: [
      'P.D. Activa la melodía nocturna arriba para completar la lectura.',
      'P.D. Amplía el grabado celeste al final de la carta.',
      'P.D. Abre el pliegue secreto antes de dormir.',
      'P.D. Que descanses con serenidad.',
      'P.D. La luna también acompaña desde aquí.',
    ],
    secretLabels: ['Verso escondido', 'Susurro nocturno'],
    secretContents: [
      'Toda luz que buscas afuera empieza en la quietud de saber esperar el alba.',
      'Incluso las noches más largas terminan cediendo ante el primer rayo tibio.',
    ],
    buttonConfigs: [
      {
        kind: 'celebration',
        label: 'Encender destellos nocturnos',
        revealText: 'Que la calma de esta noche te acompañe siempre.',
      },
    ],
    styles: [
      {
        paperTheme: 'prusia',
        paperTexture: 'algodon',
        borderDecoration: 'celeste',
        dividerDecoration: 'estrellas',
        fontFamily: 'cormorant',
        sealColor: 'azul',
        sealEmblem: 'moon',
        melody: 'nocturne',
        keepsakePreset: 'nocturne',
        keepsakeCaption: 'Estudio nocturno de constelaciones.',
      },
      {
        paperTheme: 'obsidiana',
        paperTexture: 'liso',
        borderDecoration: 'filigrana',
        dividerDecoration: 'pluma',
        fontFamily: 'playfair',
        sealColor: 'ciruela',
        sealEmblem: 'feather',
        melody: 'waltz',
        keepsakePreset: 'botanical',
        keepsakeCaption: 'Naturaleza en reposo.',
      },
      {
        paperTheme: 'papel_salvia',
        paperTexture: 'lino',
        borderDecoration: 'japon_zen',
        dividerDecoration: 'ondas',
        fontFamily: 'shippori',
        sealColor: 'esmeralda',
        sealEmblem: 'compass',
        melody: 'lofi_sereno',
        keepsakePreset: 'kyoto_sakura',
        keepsakeCaption: 'Pétalos serenos bajo el alba.',
      },
    ],
  },
  {
    category: 'Boda y Compromiso',
    tone: 'Emotiva',
    recipients: ['Queridos novios', 'Para el gran día', 'Sofía y Mateo', 'Mi futuro esposo', 'Mi futura esposa'],
    senders: ['Con todo mi amor', 'Sus testigos', 'Quien celebra su amor', 'Familia y amigos', 'Con emoción'],
    cities: ['Sevilla', 'Toscana', 'Cartagena', 'Oporto', 'Mendoza'],
    salutations: [
      'En el comienzo de su vida juntos,',
      'Para celebrar este sí para siempre,',
      'Queridos novios, en su gran día:',
      'Con inmensa alegría por su boda,',
      'Al sellar esta promesa eterna,',
    ],
    openings: [
      'Verlos llegar hasta este día con tanta luz y serenidad confirma que el amor verdadero se construye con ternura y valentía.',
      'Hoy no solo celebran una ceremonia inolvidable, sino todos los años de complicidad, risas y hogar que empiezan a escribir.',
      'Que esta carta quede guardada como testigo de la emoción sincera de quienes los vimos elegirse paso a paso.',
      'Hay un brillo inconfundible en las parejas que se cuidan sin ruido y se eligen incluso en lo cotidiano.',
      'Desearles felicidad se queda corto cuando ya llevan tanta alegría compartida en la mirada.',
    ],
    middles: [
      'Deseo que su casa sea siempre un refugio amable, lleno de sobremesas largas, música en la cocina y paciencia luminosa.',
      'Que nunca pierdan la curiosidad de seguir conociéndose y celebrando tanto las metas grandes como los martes tranquilos.',
      'Cuando lleguen días de prisa, recuerden exactamente cómo se sentían hoy tomándose de la mano frente a todos.',
      'Cada brindis de esta noche celebra la historia preciosa que han tejido y los viajes que aún les esperan.',
      'Que la complicidad, el respeto y el sentido del humor sean siempre su mejor brújula compartida.',
    ],
    closings: [
      '¡Vivan los novios y viva esta nueva etapa llena de luz y aventuras!',
      'Brindamos hoy y siempre por un matrimonio sereno, alegre y generoso.',
      'Guarden este pliego entre sus recuerdos de boda para releerlo en cada aniversario.',
      'Les envío un abrazo inmenso y mis mejores deseos para toda la vida.',
      'Que la música de hoy siga sonando durante décadas en su hogar.',
    ],
    farewells: [
      'Con inmensa alegría,',
      'Brindando por ustedes,',
      'Siempre felices de acompañarlos,',
      'Con todo nuestro cariño,',
      '¡Felicidades eternas!',
    ],
    postscripts: [
      'P.D. Abre la nota secreta con nuestro deseo especial para su viaje.',
      'P.D. Sella tu respuesta al final de este recuerdo de boda.',
      'P.D. Que el primer aniversario los encuentre igual de felices.',
      'P.D. Pulsa el botón festivo para celebrar este sí.',
      'P.D. Guarda este archivo entre los tesoros del gran día.',
    ],
    secretLabels: ['Deseo para los novios', 'Brindis de boda', 'Recuerdo secreto'],
    secretContents: [
      'Que su primer año de casados esté lleno de mañanas lentas, viajes memorables y mucha paz.',
      'Siempre tendrán en nosotros un lugar al que volver y mil motivos para celebrar.',
      'No olviden guardar un trocito de esta calma para los aniversarios futuros.',
    ],
    buttonConfigs: [
      {
        kind: 'celebration',
        label: '¡Brindar por los novios!',
        revealText: '¡Por una vida entera de amor, risa y complicidad!',
      },
      {
        kind: 'promise_seal',
        label: 'Sellar bendición de boda',
        secondaryLabel: 'Deseo guardado para su nuevo hogar juntos',
        revealText: 'Deseo sellado con todo el cariño en el día de su boda.',
      },
    ],
    styles: [
      {
        paperTheme: 'algodon',
        paperTexture: 'lino',
        borderDecoration: 'medallon_real',
        dividerDecoration: 'laurel',
        fontFamily: 'greatvibes',
        sealColor: 'perla',
        sealEmblem: 'infinity',
        melody: 'waltz',
        keepsakePreset: 'botanical',
        keepsakeCaption: 'Para el álbum de bodas.',
      },
      {
        paperTheme: 'pergamino_oro',
        paperTexture: 'pergamino',
        borderDecoration: 'art_deco',
        dividerDecoration: 'corazon',
        fontFamily: 'cormorant',
        sealColor: 'oro',
        sealEmblem: 'rose',
        melody: 'nocturne',
        keepsakePreset: 'cafe_paris',
        keepsakeCaption: 'Comienzo de una historia eterna.',
      },
    ],
  },
  {
    category: 'Graduación y Logros',
    tone: 'Orgullosa',
    recipients: ['Flamante graduada', 'Nuevo graduado', 'Campeón', 'Querida colega', 'Estrella del día'],
    senders: ['Con enorme orgullo', 'Tu familia', 'Tus compañeros', 'Quien te admira', 'Con aplausos'],
    cities: ['Campus Central', 'Salamanca', 'Monterrey', 'Bogotá', 'Santiago'],
    salutations: [
      '¡Lo lograste con creces!',
      'Con el orgullo más grande,',
      'Felicidades en tu graduación,',
      'Hoy celebramos tu esfuerzo,',
      'Para quien hoy cruza la meta:',
    ],
    openings: [
      'Quienes vimos de cerca tus horas de estudio, tus desvelos y tu constancia sabemos cuánto merece celebrarse este logro.',
      'Hoy culmina una etapa exigente y se abre un horizonte lleno de proyectos a la altura de tu talento.',
      'Llegar hasta aquí no fue cuestión de suerte: fue disciplina silenciosa, curiosidad y valentía diaria.',
      'Escribirte estas líneas es nuestra forma de aplaudir de pie todo lo que has construido paso a paso.',
      'Que la emoción de este título o meta alcanzada te recuerde siempre de lo que eres capaz.',
    ],
    middles: [
      'Hubo momentos de cansancio y dudas, pero nunca soltaste el timón ni dejaste de aprender con humildad.',
      'Lleva contigo lo aprendido en las aulas y en las noches largas, pero sobre todo conserva intacta tu pasión.',
      'Tu criterio, tu generosidad con el equipo y tu entrega dejan huella dondequiera que vayas.',
      'Ahora empieza un capítulo apasionante donde podrás aportar tus ideas con voz propia y serenidad.',
      'Date permiso hoy para festejar sin prisa: te ganaste cada aplauso y cada abrazo.',
    ],
    closings: [
      '¡Felicidades por este gran paso! El futuro te espera con puertas abiertas.',
      'Brindamos por tu graduación y por los éxitos luminosos que vendrán.',
      'Nunca dejes de imaginar metas altas ni de disfrutar el camino.',
      'Todo nuestro respeto, admiración y cariño en esta fecha inolvidable.',
      'Que este logro sea apenas el primero de muchos brindis compartidos.',
    ],
    farewells: [
      'Con inmenso orgullo,',
      '¡Muchas felicidades!',
      'Admirándote siempre,',
      'Por todo lo que viene,',
      'Aplaudiendo tu logro,',
    ],
    postscripts: [
      'P.D. Revisa la biblioteca recuerdo y la nota de felicitación.',
      'P.D. El brindis de celebración corre por nuestra cuenta.',
      'P.D. Guarda esta carta junto a tus fotos de graduación.',
      'P.D. ¡Pulsa el botón para lanzar confeti en tu honor!',
      'P.D. Que nunca te falte curiosidad.',
    ],
    secretLabels: ['Mensaje de orgullo', 'Consejo para lo nuevo'],
    secretContents: [
      'No olvides celebrar tanto como trabajaste para llegar hasta hoy.',
      'Tu talento abre puertas, pero tu calidad humana hará que todos quieran caminar contigo.',
    ],
    buttonConfigs: [
      {
        kind: 'celebration',
        label: '¡Celebrar este gran logro!',
        revealText: '¡Felicidades! Todo esfuerzo sincero da frutos inolvidables.',
      },
      {
        kind: 'voucher',
        label: 'Canjear brindis de graduación',
        secondaryLabel: 'Vale por una cena celebrando tu meta',
        revealText: 'Vale activado: tú eliges dónde brindamos por este triunfo.',
      },
    ],
    styles: [
      {
        paperTheme: 'pergamino_oro',
        paperTexture: 'pergamino',
        borderDecoration: 'paspartu',
        dividerDecoration: 'laurel',
        fontFamily: 'playfair',
        sealColor: 'esmeralda',
        sealEmblem: 'compass',
        melody: 'dawn',
        keepsakePreset: 'autumn_library',
        keepsakeCaption: 'Capítulos de estudio y logros.',
      },
      {
        paperTheme: 'prusia',
        paperTexture: 'lino',
        borderDecoration: 'art_deco',
        dividerDecoration: 'estrellas',
        fontFamily: 'cinzel',
        sealColor: 'oro',
        sealEmblem: 'crown',
        melody: 'piano_lluvia',
        keepsakePreset: 'nocturne',
        keepsakeCaption: 'Horizontes nuevos por conquistar.',
      },
    ],
  },
];

export const TEMPLATE_CATEGORIES = [
  'Todas',
  'Exclusivas Pro',
  'Exclusivas Elite',
  ...BLUEPRINTS.map((b) => b.category),
];

// Deterministic combinatorial generator: 13 categories × 275 variations = 3,575 + 14 exclusivas Pro/Elite
const VARIATIONS_PER_CATEGORY = 275;
export const STANDARD_TEMPLATES_COUNT = BLUEPRINTS.length * VARIATIONS_PER_CATEGORY;
export const TOTAL_TEMPLATES_COUNT = STANDARD_TEMPLATES_COUNT + EXCLUSIVE_TEMPLATES.length;

export function buildTemplateByGlobalIndex(globalIndex: number): LetterTemplate {
  const safeIndex = Math.max(0, Math.min(TOTAL_TEMPLATES_COUNT - 1, globalIndex));
  if (safeIndex >= STANDARD_TEMPLATES_COUNT) {
    return EXCLUSIVE_TEMPLATES[safeIndex - STANDARD_TEMPLATES_COUNT];
  }

  const categoryIdx = Math.floor(safeIndex / VARIATIONS_PER_CATEGORY);
  const localIdx = safeIndex % VARIATIONS_PER_CATEGORY;

  const bp = BLUEPRINTS[categoryIdx];
  const rIdx = localIdx % bp.recipients.length;
  const oIdx = Math.floor(localIdx / 5) % bp.openings.length;
  const mIdx = Math.floor(localIdx / 25) % bp.middles.length;
  const cIdx = (localIdx + Math.floor(localIdx / 11)) % bp.closings.length;
  const sIdx = localIdx % bp.styles.length;
  const salIdx = (localIdx + 2) % bp.salutations.length;
  const fIdx = (localIdx + 1) % bp.farewells.length;
  const pIdx = localIdx % bp.postscripts.length;
  const secIdx = localIdx % bp.secretLabels.length;

  const style = bp.styles[sIdx];
  const buttonBase = bp.buttonConfigs[localIdx % bp.buttonConfigs.length];

  const data: LetterData = {
    recipient: bp.recipients[rIdx],
    sender: bp.senders[(localIdx + 1) % bp.senders.length],
    city: bp.cities[(localIdx + 3) % bp.cities.length],
    dateLabel: '24 de noviembre, 2026',
    salutation: bp.salutations[salIdx],
    body: `${bp.openings[oIdx]}\n\n${bp.middles[mIdx]}\n\n${bp.closings[cIdx]}`,
    farewell: bp.farewells[fIdx],
    postscript: bp.postscripts[pIdx],
    paperTheme: style.paperTheme,
    paperTexture: style.paperTexture,
    borderDecoration: style.borderDecoration,
    dividerDecoration: style.dividerDecoration,
    fontFamily: style.fontFamily,
    fontSize: 'standard',
    textAlign: 'left',
    lineSpacing: 'relaxed',
    sealColor: style.sealColor,
    sealEmblem: style.sealEmblem,
    melody: style.melody,
    musicVolume: 75,
    musicLoop: true,
    useDropCap: localIdx % 3 !== 2,
    keepsakePreset: style.keepsakePreset,
    keepsakeCaption: style.keepsakeCaption,
    photoEdits: { ...DEFAULT_PHOTO_EDITS },
    videoEdits: { ...DEFAULT_VIDEO_EDITS },
    animation: { ...DEFAULT_ANIMATION },
    secretNotes: [
      {
        id: `tpl-note-${safeIndex}`,
        label: bp.secretLabels[secIdx],
        content: bp.secretContents[secIdx % bp.secretContents.length],
      },
    ],
    interactiveButtons: [
      {
        id: `tpl-btn-${safeIndex}`,
        kind: buttonBase.kind,
        label: buttonBase.label,
        secondaryLabel: buttonBase.secondaryLabel,
        revealText: buttonBase.revealText,
      },
    ],
    stickers: [
      {
        id: `tpl-stk-${safeIndex}`,
        kind:
          categoryIdx === 11
            ? 'ramo_rosas'
            : categoryIdx === 12
            ? 'pergamino_real'
            : categoryIdx === 9
            ? 'vela_romantica'
            : categoryIdx === 10
            ? 'constelacion'
            : categoryIdx === 2
            ? 'taza_cafe'
            : categoryIdx === 5
            ? 'girasol'
            : categoryIdx === 1
            ? 'copa_brindis'
            : categoryIdx === 0
            ? 'corazon_lacre'
            : categoryIdx === 7
            ? 'origami_grulla'
            : 'pluma_tintero',
        position: 'top-right',
        size: 'md',
        rotation: (safeIndex % 2 === 0 ? 1 : -1) * 7,
        note: bp.tone,
      },
    ],
  };

  return {
    id: `tpl-${safeIndex + 1}`,
    index: safeIndex + 1,
    title: `${bp.category} · Edición ${localIdx + 1}`,
    category: bp.category,
    tone: bp.tone,
    summary: bp.openings[oIdx],
    requiredPlan: isTemplateFreeInBasico(safeIndex + 1) ? 'basico' : 'pro',
    isExclusive: false,
    data,
  };
}

export type TemplateTierFilter = 'all' | 'free' | 'pro_exclusive' | 'elite_exclusive';

export function queryTemplates(options: {
  category: string;
  search: string;
  page: number;
  pageSize: number;
  tierFilter?: TemplateTierFilter;
}): { items: LetterTemplate[]; totalMatches: number; totalPages: number } {
  const { category, search, page, pageSize, tierFilter = 'all' } = options;
  const normalizedSearch = search.trim().toLowerCase();

  const matchesSearch = (tpl: LetterTemplate): boolean => {
    if (!normalizedSearch) return true;
    const highlights = (tpl.exclusiveHighlights ?? []).join(' ');
    const haystack = `${tpl.title} ${tpl.category} ${tpl.tone} ${tpl.summary} ${highlights} ${tpl.data.salutation} ${tpl.data.body} ${tpl.data.recipient}`.toLowerCase();
    return haystack.includes(normalizedSearch);
  };

  const matchingIndices: number[] = [];

  // Include Exclusive Templates first when filtered specifically OR matching search/category
  const wantProExclusives =
    tierFilter === 'pro_exclusive' ||
    category === 'Exclusivas Pro' ||
    (tierFilter === 'all' && category === 'Todas' && Boolean(normalizedSearch));
  const wantEliteExclusives =
    tierFilter === 'elite_exclusive' ||
    category === 'Exclusivas Elite' ||
    (tierFilter === 'all' && category === 'Todas' && Boolean(normalizedSearch));

  if (
    category === 'Exclusivas Pro' ||
    category === 'Exclusivas Elite' ||
    tierFilter === 'pro_exclusive' ||
    tierFilter === 'elite_exclusive'
  ) {
    for (let j = 0; j < EXCLUSIVE_TEMPLATES.length; j++) {
      const exc = EXCLUSIVE_TEMPLATES[j];
      if (tierFilter === 'pro_exclusive' && exc.requiredPlan !== 'pro') continue;
      if (tierFilter === 'elite_exclusive' && exc.requiredPlan !== 'elite') continue;
      if (category === 'Exclusivas Pro' && exc.requiredPlan !== 'pro') continue;
      if (category === 'Exclusivas Elite' && exc.requiredPlan !== 'elite') continue;
      if (!matchesSearch(exc)) continue;
      matchingIndices.push(STANDARD_TEMPLATES_COUNT + j);
    }
  } else {
    if (wantEliteExclusives || wantProExclusives) {
      for (let j = 0; j < EXCLUSIVE_TEMPLATES.length; j++) {
        const exc = EXCLUSIVE_TEMPLATES[j];
        if (matchesSearch(exc)) {
          matchingIndices.push(STANDARD_TEMPLATES_COUNT + j);
        }
      }
    }

    for (let i = 0; i < STANDARD_TEMPLATES_COUNT; i++) {
      const categoryIdx = Math.floor(i / VARIATIONS_PER_CATEGORY);
      const bp = BLUEPRINTS[categoryIdx];

      if (category !== 'Todas' && bp.category !== category) continue;
      if (tierFilter === 'free' && !isTemplateFreeInBasico(i + 1)) continue;

      if (!normalizedSearch) {
        matchingIndices.push(i);
        continue;
      }

      const tpl = buildTemplateByGlobalIndex(i);
      if (matchesSearch(tpl)) {
        matchingIndices.push(i);
      }
    }
  }

  const totalMatches = matchingIndices.length;
  const totalPages = Math.max(1, Math.ceil(totalMatches / pageSize));
  const safePage = Math.max(1, Math.min(totalPages, page));
  const start = (safePage - 1) * pageSize;
  const slice = matchingIndices.slice(start, start + pageSize);

  return {
    items: slice.map((idx) => buildTemplateByGlobalIndex(idx)),
    totalMatches,
    totalPages,
  };
}
