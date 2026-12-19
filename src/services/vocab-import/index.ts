// Vocabulary Import Service
// Handles importing from CSV, Anki decks, and frequency lists

import type { NewWord, CEFRLevel } from '../../types';

// Common Spanish frequency words by CEFR level (seed data)
export const FREQUENCY_LISTS: Record<CEFRLevel, Array<{ word: string; translation: string; example: string }>> = {
  A1: [
    { word: 'hola', translation: 'hallo', example: '¡Hola! ¿Cómo estás?' },
    { word: 'gracias', translation: 'danke', example: 'Gracias por tu ayuda.' },
    { word: 'por favor', translation: 'bitte', example: 'Un café, por favor.' },
    { word: 'sí', translation: 'ja', example: 'Sí, quiero ir.' },
    { word: 'no', translation: 'nein', example: 'No, no puedo.' },
    { word: 'buenos días', translation: 'guten Morgen', example: '¡Buenos días a todos!' },
    { word: 'buenas tardes', translation: 'guten Tag', example: 'Buenas tardes, señor.' },
    { word: 'buenas noches', translation: 'gute Nacht', example: 'Buenas noches, mamá.' },
    { word: 'adiós', translation: 'auf Wiedersehen', example: 'Adiós, nos vemos mañana.' },
    { word: 'perdón', translation: 'entschuldigung', example: 'Perdón, ¿dónde está el baño?' },
    { word: 'agua', translation: 'Wasser', example: 'Quiero un vaso de agua.' },
    { word: 'comida', translation: 'Essen', example: 'La comida está rica.' },
    { word: 'casa', translation: 'Haus', example: 'Mi casa es grande.' },
    { word: 'trabajo', translation: 'Arbeit', example: 'Tengo mucho trabajo.' },
    { word: 'escuela', translation: 'Schule', example: 'Los niños van a la escuela.' },
    { word: 'amigo', translation: 'Freund', example: 'Juan es mi amigo.' },
    { word: 'familia', translation: 'Familie', example: 'Mi familia es grande.' },
    { word: 'hombre', translation: 'Mann', example: 'Ese hombre es alto.' },
    { word: 'mujer', translation: 'Frau', example: 'La mujer lee un libro.' },
    { word: 'niño', translation: 'Kind', example: 'El niño juega en el parque.' },
    { word: 'niña', translation: 'Mädchen', example: 'La niña tiene una muñeca.' },
    { word: 'perro', translation: 'Hund', example: 'Mi perro se llama Rex.' },
    { word: 'gato', translation: 'Katze', example: 'El gato duerme mucho.' },
    { word: 'libro', translation: 'Buch', example: 'Leo un libro interesante.' },
    { word: 'mesa', translation: 'Tisch', example: 'La mesa es de madera.' },
    { word: 'silla', translation: 'Stuhl', example: 'Me siento en la silla.' },
    { word: 'puerta', translation: 'Tür', example: 'La puerta está abierta.' },
    { word: 'ventana', translation: 'Fenster', example: 'Abro la ventana.' },
    { word: 'coche', translation: 'Auto', example: 'Mi coche es rojo.' },
    { word: 'calle', translation: 'Straße', example: 'La calle es ancha.' },
    { word: 'ciudad', translation: 'Stadt', example: 'Madrid es una gran ciudad.' },
    { word: 'país', translation: 'Land', example: 'España es mi país.' },
    { word: 'tiempo', translation: 'Zeit/Wetter', example: '¿Qué tiempo hace hoy?' },
    { word: 'día', translation: 'Tag', example: 'Hoy es un buen día.' },
    { word: 'noche', translation: 'Nacht', example: 'La noche es oscura.' },
    { word: 'mañana', translation: 'Morgen/Vormittag', example: 'Mañana voy al cine.' },
    { word: 'tarde', translation: 'Nachmittag', example: 'Por la tarde estudio.' },
    { word: 'año', translation: 'Jahr', example: 'Este año es 2024.' },
    { word: 'mes', translation: 'Monat', example: 'Enero es el primer mes.' },
    { word: 'semana', translation: 'Woche', example: 'La semana tiene siete días.' },
    { word: 'hora', translation: 'Stunde/Uhrzeit', example: '¿Qué hora es?' },
    { word: 'minuto', translation: 'Minute', example: 'Espero un minuto.' },
    { word: 'ahora', translation: 'jetzt', example: 'Ahora voy a casa.' },
    { word: 'hoy', translation: 'heute', example: 'Hoy hace sol.' },
    { word: 'ayer', translation: 'gestern', example: 'Ayer llovió mucho.' },
    { word: 'mañana', translation: 'morgen', example: 'Mañana será mejor.' },
    { word: 'siempre', translation: 'immer', example: 'Siempre llego temprano.' },
    { word: 'nunca', translation: 'nie', example: 'Nunca como carne.' },
    { word: 'a veces', translation: 'manchmal', example: 'A veces voy al gym.' },
    { word: 'bien', translation: 'gut', example: 'Estoy muy bien.' },
    { word: 'mal', translation: 'schlecht', example: 'Me siento mal.' },
    { word: 'grande', translation: 'groß', example: 'La casa es grande.' },
    { word: 'pequeño', translation: 'klein', example: 'El perro es pequeño.' },
    { word: 'nuevo', translation: 'neu', example: 'Tengo un coche nuevo.' },
    { word: 'viejo', translation: 'alt', example: 'Este libro es muy viejo.' },
    { word: 'bueno', translation: 'gut', example: 'Es un buen amigo.' },
    { word: 'malo', translation: 'schlecht', example: 'El tiempo está malo.' },
    { word: 'bonito', translation: 'schön', example: '¡Qué bonita flor!' },
    { word: 'feo', translation: 'hässlich', example: 'Ese cuadro es feo.' },
    { word: 'caliente', translation: 'heiß', example: 'El café está caliente.' },
    { word: 'frío', translation: 'kalt', example: 'Hace frío afuera.' },
    { word: 'fácil', translation: 'einfach', example: 'Es muy fácil.' },
    { word: 'difícil', translation: 'schwierig', example: 'El examen es difícil.' },
    { word: 'rápido', translation: 'schnell', example: 'El coche es rápido.' },
    { word: 'lento', translation: 'langsam', example: 'Camino muy lento.' },
    { word: 'cerca', translation: 'nah', example: 'Vivo cerca de aquí.' },
    { word: 'lejos', translation: 'weit', example: 'La playa está lejos.' },
    { word: 'arriba', translation: 'oben', example: 'Subo arriba.' },
    { word: 'abajo', translation: 'unten', example: 'Bajo abajo.' },
    { word: 'dentro', translation: 'drinnen', example: 'Estoy dentro de la casa.' },
    { word: 'fuera', translation: 'draußen', example: 'Los niños juegan fuera.' },
    { word: 'aquí', translation: 'hier', example: 'Ven aquí, por favor.' },
    { word: 'allí', translation: 'dort', example: 'Mi casa está allí.' },
    { word: 'izquierda', translation: 'links', example: 'Gira a la izquierda.' },
    { word: 'derecha', translation: 'rechts', example: 'Gira a la derecha.' },
    { word: 'delante', translation: 'vorne', example: 'El coche está delante.' },
    { word: 'detrás', translation: 'hinten', example: 'El perro está detrás.' },
    { word: 'encima', translation: 'oben drauf', example: 'El libro está encima de la mesa.' },
    { word: 'debajo', translation: 'unten drunter', example: 'El gato está debajo de la cama.' },
  ],
  A2: [
    { word: 'trabajar', translation: 'arbeiten', example: 'Trabajo en una oficina.' },
    { word: 'estudiar', translation: 'studieren', example: 'Estudio español cada día.' },
    { word: 'aprender', translation: 'lernen', example: 'Aprendo rápido.' },
    { word: 'enseñar', translation: 'lehren', example: 'Ella enseña matemáticas.' },
    { word: 'leer', translation: 'lesen', example: 'Leo el periódico.' },
    { word: 'escribir', translation: 'schreiben', example: 'Escribo una carta.' },
    { word: 'hablar', translation: 'sprechen', example: 'Hablamos por teléfono.' },
    { word: 'escuchar', translation: 'zuhören', example: 'Escucho música.' },
    { word: 'ver', translation: 'sehen', example: 'Veo la televisión.' },
    { word: 'mirar', translation: 'anschauen', example: 'Miro el reloj.' },
    { word: 'comer', translation: 'essen', example: 'Comemos a las dos.' },
    { word: 'beber', translation: 'trinken', example: 'Bebo agua fría.' },
    { word: 'cocinar', translation: 'kochen', example: 'Mi madre cocina bien.' },
    { word: 'dormir', translation: 'schlafen', example: 'Duermo ocho horas.' },
    { word: 'despertar', translation: 'aufwachen', example: 'Me despierto a las siete.' },
    { word: 'levantar', translation: 'aufstehen', example: 'Me levanto temprano.' },
    { word: 'duchar', translation: 'duschen', example: 'Me ducho por la mañana.' },
    { word: 'vestir', translation: 'ankleiden', example: 'Me visto rápido.' },
    { word: 'comprar', translation: 'kaufen', example: 'Compro pan en la panadería.' },
    { word: 'vender', translation: 'verkaufen', example: 'Venden frutas frescas.' },
    { word: 'pagar', translation: 'bezahlen', example: 'Pago con tarjeta.' },
    { word: 'costar', translation: 'kosten', example: '¿Cuánto cuesta esto?' },
    { word: 'gastar', translation: 'ausgeben', example: 'Gasto poco dinero.' },
    { word: 'ahorrar', translation: 'sparen', example: 'Ahorro para vacaciones.' },
    { word: 'ganar', translation: 'verdienen/gewinnen', example: 'Gano bien en mi trabajo.' },
    { word: 'perder', translation: 'verlieren', example: 'No quiero perder.' },
    { word: 'encontrar', translation: 'finden', example: 'Encuentro mis llaves.' },
    { word: 'buscar', translation: 'suchen', example: 'Busco mi móvil.' },
    { word: 'necesitar', translation: 'brauchen', example: 'Necesito ayuda.' },
    { word: 'querer', translation: 'wollen', example: 'Quiero ir al cine.' },
    { word: 'poder', translation: 'können', example: 'Puedo nadar.' },
    { word: 'deber', translation: 'müssen/sollen', example: 'Debo estudiar más.' },
    { word: 'tener que', translation: 'müssen', example: 'Tengo que irme ya.' },
    { word: 'ir', translation: 'gehen', example: 'Voy a la playa.' },
    { word: 'venir', translation: 'kommen', example: 'Viene mi hermano.' },
    { word: 'llegar', translation: 'ankommen', example: 'Llegamos a las tres.' },
    { word: 'salir', translation: 'rausgehen/verlassen', example: 'Salgo con amigos.' },
    { word: 'entrar', translation: 'reingehen', example: 'Entro en la tienda.' },
    { word: 'subir', translation: 'hochgehen', example: 'Subo las escaleras.' },
    { word: 'bajar', translation: 'runtergehen', example: 'Bajo del autobús.' },
    { word: 'caminar', translation: 'spazieren', example: 'Camino por el parque.' },
    { word: 'correr', translation: 'rennen', example: 'Corro cada mañana.' },
    { word: 'nadar', translation: 'schwimmen', example: 'Nado en el mar.' },
    { word: 'conducir', translation: 'fahren', example: 'Conduzco con cuidado.' },
    { word: 'volar', translation: 'fliegen', example: 'Vuelo a Madrid.' },
    { word: 'viajar', translation: 'reisen', example: 'Viajo mucho por trabajo.' },
    { word: 'visitar', translation: 'besuchen', example: 'Visito a mis abuelos.' },
    { word: 'conocer', translation: 'kennen/lernen', example: 'Conozco bien Barcelona.' },
    { word: 'saber', translation: 'wissen', example: 'Sé la respuesta.' },
    { word: 'entender', translation: 'verstehen', example: 'Entiendo español.' },
    { word: 'comprender', translation: 'verstehen', example: 'Comprendo el problema.' },
    { word: 'pensar', translation: 'denken', example: 'Pienso en ti.' },
    { word: 'creer', translation: 'glauben', example: 'Creo que sí.' },
    { word: 'parecer', translation: 'scheinen', example: 'Parece fácil.' },
    { word: 'recordar', translation: 'erinnern', example: 'Recuerdo tu nombre.' },
    { word: 'olvidar', translation: 'vergessen', example: 'Olvido las llaves.' },
    { word: 'decidir', translation: 'entscheiden', example: 'Decido quedarme.' },
    { word: 'elegir', translation: 'wählen', example: 'Eligo el rojo.' },
    { word: 'preferir', translation: 'bevorzugen', example: 'Prefiero el té.' },
    { word: 'gustar', translation: 'gefallen', example: 'Me gusta el chocolate.' },
    { word: 'encantar', translation: 'begeistern', example: 'Me encanta España.' },
    { word: 'odiar', translation: 'hassen', example: 'Odio el frío.' },
    { word: 'amar', translation: 'lieben', example: 'Amo a mi familia.' },
    { word: 'extrañar', translation: 'vermissen', example: 'Te extraño mucho.' },
    { word: 'llamar', translation: 'anrufen', example: 'Te llamo mañana.' },
    { word: 'escribir', translation: 'schreiben', example: 'Escribo un email.' },
    { word: 'enviar', translation: 'schicken', example: 'Envío el paquete.' },
    { word: 'recibir', translation: 'empfangen', example: 'Recibo una carta.' },
    { word: 'leer', translation: 'lesen', example: 'Leo el mensaje.' },
    { word: 'contestar', translation: 'antworten', example: 'Contesto rápido.' },
    { word: 'preguntar', translation: 'fragen', example: 'Pregunto la hora.' },
    { word: 'responder', translation: 'antworten', example: 'Respondo a la pregunta.' },
    { word: 'explicar', translation: 'erklären', example: 'Explico la regla.' },
    { word: 'entender', translation: 'verstehen', example: 'Entiendo la explicación.' },
    { word: 'aprender', translation: 'lernen', example: 'Aprendo nuevas palabras.' },
    { word: 'enseñar', translation: 'lehren', example: 'Enseño a mi hermano.' },
    { word: 'estudiar', translation: 'studieren', example: 'Estudio para el examen.' },
    { word: 'practicar', translation: 'üben', example: 'Practico español.' },
    { word: 'repasar', translation: 'wiederholen', example: 'Repaso la lección.' },
    { word: 'memorizar', translation: 'auswendig lernen', example: 'Memorizo el vocabulario.' },
    { word: 'olvidar', translation: 'vergessen', example: 'Olvido la palabra.' },
    { word: 'recordar', translation: 'erinnern', example: 'Recuerdo la regla.' },
  ],
  B1: [
    { word: 'desarrollar', translation: 'entwickeln', example: 'Desarrollamos un nuevo proyecto.' },
    { word: 'crear', translation: 'erschaffen', example: 'Crea un arte único.' },
    { word: 'inventar', translation: 'erfinden', example: 'Inventó una máquina.' },
    { word: 'descubrir', translation: 'entdecken', example: 'Descubrí un lugar nuevo.' },
    { word: 'investigar', translation: 'untersuchen', example: 'Investigo el tema.' },
    { word: 'analizar', translation: 'analysieren', example: 'Analizo los datos.' },
    { word: 'comparar', translation: 'vergleichen', example: 'Compro precios.' },
    { word: 'diferenciar', translation: 'unterscheiden', example: 'Diferencio los colores.' },
    { word: 'clasificar', translation: 'klassifizieren', example: 'Clasifico los documentos.' },
    { word: 'organizar', translation: 'organisieren', example: 'Organizo la fiesta.' },
    { word: 'planificar', translation: 'planen', example: 'Planifico mis vacaciones.' },
    { word: 'programar', translation: 'programmieren', example: 'Programo en Python.' },
    { word: 'diseñar', translation: 'designen', example: 'Diseño páginas web.' },
    { word: 'construir', translation: 'bauen', example: 'Construimos una casa.' },
    { word: 'fabricar', translation: 'herstellen', example: 'Fabrican coches.' },
    { word: 'producir', translation: 'produzieren', example: 'Producen vino.' },
    { word: 'cultivar', translation: 'anbauen', example: 'Cultivan tomates.' },
    { word: 'cosechar', translation: 'ernten', example: 'Cosechamos trigo.' },
    { word: 'vender', translation: 'verkaufen', example: 'Venden la cosecha.' },
    { word: 'comprar', translation: 'kaufen', example: 'Compro materiales.' },
    { word: 'importar', translation: 'importieren', example: 'Importan café.' },
    { word: 'exportar', translation: 'exportieren', example: 'Exportan aceite.' },
    { word: 'comercializar', translation: 'vermarkten', example: 'Comercializan el producto.' },
    { word: 'publicitar', translation: 'werben', example: 'Publicitan en TV.' },
    { word: 'vender', translation: 'verkaufen', example: 'Venden online.' },
    { word: 'facturar', translation: 'rechnen ab', example: 'Facturo al cliente.' },
    { word: 'cobrar', translation: 'kassieren', example: 'Cobro la cuenta.' },
    { word: 'pagar', translation: 'bezahlen', example: 'Pago la factura.' },
    { word: 'financiar', translation: 'finanzieren', example: 'Financio el proyecto.' },
    { word: 'invertir', translation: 'investieren', example: 'Invierto en bolsa.' },
    { word: 'ahorrar', translation: 'sparen', example: 'Ahorro para la jubilación.' },
    { word: 'gastar', translation: 'ausgeben', example: 'Gasto en caprichos.' },
    { word: 'presupuestar', translation: 'budgetieren', example: 'Presupuesto el viaje.' },
    { word: 'economizar', translation: 'einsparen', example: 'Economizo recursos.' },
    { word: 'derrochar', translation: 'verschwenden', example: 'No derroches agua.' },
    { word: 'aprovechar', translation: 'nutzen', example: 'Aprovecho la oferta.' },
    { word: 'disfrutar', translation: 'genießen', example: 'Disfruto la vida.' },
    { word: 'gozar', translation: 'genießen', example: 'Gozo de buena salud.' },
    { word: 'sufrir', translation: 'leiden', example: 'Sufro de alergias.' },
    { word: 'padecer', translation: 'leiden', example: 'Padezco dolor de cabeza.' },
    { word: 'enfermar', translation: 'krank werden', example: 'Me enfermé ayer.' },
    { word: 'curar', translation: 'heilen', example: 'El médico me curó.' },
    { word: 'sanar', translation: 'heilen', example: 'La herida sana rápido.' },
    { word: 'tratar', translation: 'behandeln', example: 'Trato la infección.' },
    { word: 'cuidar', translation: 'pflegen', example: 'Cuido a mi abuela.' },
    { word: 'proteger', translation: 'schützen', example: 'Protejo el medio ambiente.' },
    { word: 'defender', translation: 'verteidigen', example: 'Defiendo mis derechos.' },
    { word: 'apoyar', translation: 'unterstützen', example: 'Apoyo a mi equipo.' },
    { word: 'ayudar', translation: 'helfen', example: 'Ayudo a los demás.' },
    { word: 'colaborar', translation: 'kooperieren', example: 'Colaboramos en el proyecto.' },
    { word: 'cooperar', translation: 'kooperieren', example: 'Cooperan con la policía.' },
    { word: 'participar', translation: 'teilnehmen', example: 'Participo en la reunión.' },
    { word: 'contribuir', translation: 'beitragen', example: 'Contribuyo con ideas.' },
    { word: 'compartir', translation: 'teilen', example: 'Comparto mi comida.' },
    { word: 'repartir', translation: 'verteilen', example: 'Reparto las cartas.' },
    { word: 'distribuir', translation: 'verteilen', example: 'Distribuyen comida.' },
    { word: 'entregar', translation: 'übergeben', example: 'Entregué el paquete.' },
    { word: 'recibir', translation: 'empfangen', example: 'Recibí un regalo.' },
    { word: 'aceptar', translation: 'akzeptieren', example: 'Acepto la invitación.' },
    { word: 'rechazar', translation: 'ablehnen', example: 'Rechazo la oferta.' },
    { word: 'negar', translation: 'verweigern', example: 'Niego la acusación.' },
    { word: 'confirmar', translation: 'bestätigen', example: 'Confirmo la reserva.' },
    { word: 'verificar', translation: 'verifizieren', example: 'Verifico los datos.' },
    { word: 'comprobar', translation: 'prüfen', example: 'Compruebo el correo.' },
    { word: 'revisar', translation: 'überprüfen', example: 'Reviso el contrato.' },
    { word: 'inspeccionar', translation: 'inspizieren', example: 'Inspeccionan la casa.' },
    { word: 'examinar', translation: 'untersuchen', example: 'Examina el paciente.' },
    { word: 'analizar', translation: 'analysieren', example: 'Analizan la sangre.' },
    { word: 'diagnosticar', translation: 'diagnostizieren', example: 'Diagnostican la gripe.' },
    { word: 'recetar', translation: 'verschreiben', example: 'Receta antibióticos.' },
    { word: 'medicar', translation: 'medikamentieren', example: 'Medico al enfermo.' },
    { word: 'operar', translation: 'operieren', example: 'Operan el corazón.' },
    { word: 'intervenir', translation: 'eingreifen', example: 'Intervienen quirúrgicamente.' },
    { word: 'trasplantar', translation: 'transplantieren', example: 'Trasplantan el riñón.' },
    { word: 'donar', translation: 'spenden', example: 'Dono sangre.' },
    { word: 'trasfundir', translation: 'transfundieren', example: 'Transfunden plasma.' },
  ],
  B2: [
    { word: 'implementar', translation: 'implementieren', example: 'Implementamos el software.' },
    { word: 'optimizar', translation: 'optimieren', example: 'Optimizo el código.' },
    { word: 'mejorar', translation: 'verbessern', example: 'Mejoramos el proceso.' },
    { word: 'perfeccionar', translation: 'perfektionieren', example: 'Perfecciono mi técnica.' },
    { word: 'pulir', translation: 'polieren/feinschleifen', example: 'Pulí el discurso.' },
    { word: 'refinar', translation: 'verfeinern', example: 'Refinan el petróleo.' },
    { word: 'depurar', translation: 'bereinigen', example: 'Depuro el programa.' },
    { word: 'simplificar', translation: 'vereinfachen', example: 'Simplifico la explicación.' },
    { word: 'complejizar', translation: 'verkomplizieren', example: 'No complejices el tema.' },
    { word: 'profundizar', translation: 'vertiefen', example: 'Profundizo en el tema.' },
    { word: 'ampliar', translation: 'erweitern', example: 'Ampliamos la red.' },
    { word: 'extender', translation: 'ausdehnen', example: 'Extienden el plazo.' },
    { word: 'expandir', translation: 'expandieren', example: 'Expanden el negocio.' },
    { word: 'escalar', translation: 'skalieren', example: 'Escalamos la startup.' },
    { word: 'crecer', translation: 'wachsen', example: 'La empresa crece rápido.' },
    { word: 'desarrollarse', translation: 'sich entwickeln', example: 'Se desarrolla bien.' },
    { word: 'evolucionar', translation: 'evolvieren', example: 'La tecnología evoluciona.' },
    { word: 'transformar', translation: 'transformieren', example: 'Transforman la industria.' },
    { word: 'revolucionar', translation: 'revolutionieren', example: 'Revolucionan el mercado.' },
    { word: 'innovar', translation: 'innovieren', example: 'Innovamos constantemente.' },
    { word: 'inventar', translation: 'erfinden', example: 'Inventaron el futuro.' },
    { word: 'patentar', translation: 'patentieren', example: 'Patentan la invención.' },
    { word: 'registrar', translation: 'registrieren', example: 'Registro la marca.' },
    { word: 'proteger', translation: 'schützen', example: 'Protejo la propiedad intelectual.' },
    { word: 'licenciar', translation: 'lizenzieren', example: 'Licencian la tecnología.' },
    { word: 'franquiciar', translation: 'franchisen', example: 'Franquician el modelo.' },
    { word: 'globalizar', translation: 'globalisieren', example: 'Globalizan la marca.' },
    { word: 'internacionalizar', translation: 'internationalisieren', example: 'Internacionalizan la empresa.' },
    { word: 'exportar', translation: 'exportieren', example: 'Exportan a 50 países.' },
    { word: 'importar', translation: 'importieren', example: 'Importan materias primas.' },
    { word: 'comerciar', translation: 'handeln', example: 'Comercian con Asia.' },
    { word: 'negociar', translation: 'verhandeln', example: 'Negocian el tratado.' },
    { word: 'acordar', translation: 'vereinbaren', example: 'Acordamos el precio.' },
    { word: 'convenir', translation: 'einigen', example: 'Conviene a ambas partes.' },
    { word: 'pactar', translation: 'paktieren', example: 'Pactan la alianza.' },
    { word: 'firmar', translation: 'unterschreiben', example: 'Firman el contrato.' },
    { word: 'rubricar', translation: 'paraphieren', example: 'Rubrican el acuerdo.' },
    { word: 'sellar', translation: 'besiegeln', example: 'Sellaron el trato.' },
    { word: 'cumplir', translation: 'erfüllen', example: 'Cumplo mi promesa.' },
    { word: 'respetar', translation: 'respektieren', example: 'Respeto las normas.' },
    { word: 'observar', translation: 'beobachten/einhalten', example: 'Observo el protocolo.' },
    { word: 'acatar', translation: 'befolgen', example: 'Acato la orden.' },
    { word: 'obedecer', translation: 'gehorchen', example: 'Obedezco a mi jefe.' },
    { word: 'seguir', translation: 'folgen', example: 'Sigo las instrucciones.' },
    { word: 'adherir', translation: 'anhängen/beitreten', example: 'Me adhiero al sindicato.' },
    { word: 'afiliar', translation: 'anmelden', example: 'Me afilio al partido.' },
    { word: 'inscribir', translation: 'einschreiben', example: 'Me inscribo en el curso.' },
    { word: 'matricular', translation: 'immatrikulieren', example: 'Matriculo a mi hijo.' },
    { word: 'registrar', translation: 'registrieren', example: 'Registro el dominio.' },
    { word: 'anotar', translation: 'notieren', example: 'Anoto la cita.' },
    { word: 'apuntar', translation: 'notieren/vormerken', example: 'Apunto en la agenda.' },
    { word: 'registrar', translation: 'aufnehmen', example: 'Registran la queja.' },
    { word: 'documentar', translation: 'dokumentieren', example: 'Documentan el proceso.' },
    { word: 'archivar', translation: 'archivieren', example: 'Archivo los documentos.' },
    { word: 'guardar', translation: 'speichern/aufbewahren', example: 'Guardo el archivo.' },
    { word: 'conservar', translation: 'konservieren/bewahren', example: 'Conservo el recuerdo.' },
    { word: 'preservar', translation: 'bewahren', example: 'Preservan la naturaleza.' },
    { word: 'mantener', translation: 'erhalten/warten', example: 'Mantengo el coche.' },
    { word: 'sostener', translation: 'tragen/halten', example: 'Sostengo la caja.' },
    { word: 'sujetar', translation: 'befestigen', example: 'Sujeto la cuerda.' },
    { word: 'fijar', translation: 'befestigen/fixieren', example: 'Fijo el cuadro.' },
    { word: 'pegar', translation: 'kleben', example: 'Pego el cartel.' },
    { word: 'engomar', translation: 'einkleben', example: 'Engomo el sello.' },
    { word: 'encolar', translation: 'leimen', example: 'Encolo la madera.' },
    { word: 'soldar', translation: 'schweißen/löten', example: 'Soldan el tubo.' },
    { word: 'atar', translation: 'binden', example: 'Ato los cordones.' },
    { word: 'anudar', translation: 'knoten', example: 'Anudo la corbata.' },
    { word: 'enlazar', translation: 'verknüpfen', example: 'Enlazan las páginas.' },
    { word: 'conectar', translation: 'verbinden', example: 'Conecto el cable.' },
    { word: 'enchufar', translation: 'einstecken', example: 'Enchufo la lámpara.' },
    { word: 'conectar', translation: 'anschließen', example: 'Conectan a internet.' },
    { word: 'sincronizar', translation: 'synchronisieren', example: 'Sincronizo el móvil.' },
    { word: 'actualizar', translation: 'aktualisieren', example: 'Actualizo el sistema.' },
    { word: 'modernizar', translation: 'modernisieren', example: 'Modernizan la fábrica.' },
    { word: 'renovar', translation: 'erneuern', example: 'Renuevo el pasaporte.' },
    { word: 'reemplazar', translation: 'ersetzen', example: 'Reemplazo la pieza.' },
    { word: 'sustituir', translation: 'ersetzen', example: 'Sustituyo al jefe.' },
    { word: 'cambiar', translation: 'wechseln/ändern', example: 'Cambio de opinión.' },
    { word: 'modificar', translation: 'modifizieren', example: 'Modifico el diseño.' },
    { word: 'alterar', translation: 'verändern', example: 'No alteres el orden.' },
    { word: 'variar', translation: 'variieren', example: 'Varían el menú.' },
    { word: 'diversificar', translation: 'diversifizieren', example: 'Diversifican la cartera.' },
  ],
};

// Parse CSV content into vocabulary items
export function parseCSV(csvContent: string): Array<{ word: string; translation: string; example: string; level?: CEFRLevel }> {
  const lines = csvContent.trim().split('\n');
  if (lines.length < 2) return [];

  // Detect header
  const header = lines[0].toLowerCase();
  const hasHeader = header.includes('word') || header.includes('translation') || header.includes('example');

  const startIndex = hasHeader ? 1 : 0;
  const results: Array<{ word: string; translation: string; example: string; level?: CEFRLevel }> = [];

  for (let i = startIndex; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Simple CSV parsing (handles quoted fields)
    const fields: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let j = 0; j < line.length; j++) {
      const char = line[j];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        fields.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    fields.push(current.trim());

    if (fields.length >= 2) {
      results.push({
        word: fields[0].replace(/^"|"$/g, ''),
        translation: fields[1].replace(/^"|"$/g, ''),
        example: fields[2]?.replace(/^"|"$/g, '') || '',
        level: (fields[3] as CEFRLevel) || undefined,
      });
    }
  }

  return results;
}

// Parse Anki deck (.apkg) - simplified, expects extracted JSON
// Note: Full .apkg parsing requires JSZip + SQLite parsing, which is heavy.
// For now, we support importing from Anki's exported JSON/text format.
export function parseAnkiExport(content: string): Array<{ word: string; translation: string; example: string; level?: CEFRLevel }> {
  try {
    // Try JSON first (Anki 2.1+ export format)
    const data = JSON.parse(content);
    if (Array.isArray(data)) {
      return data.map((card: any) => ({
        word: card.front || card.word || '',
        translation: card.back || card.translation || '',
        example: card.example || '',
        level: card.level || undefined,
      })).filter((item: any) => item.word && item.translation);
    }
    if (data.notes && Array.isArray(data.notes)) {
      return data.notes.map((note: any) => ({
        word: note.fields?.[0] || note.word || '',
        translation: note.fields?.[1] || note.translation || '',
        example: note.fields?.[2] || note.example || '',
        level: note.tags?.find((t: string) => ['A1', 'A2', 'B1', 'B2'].includes(t)) as CEFRLevel || undefined,
      })).filter((item: any) => item.word && item.translation);
    }
  } catch {
    // Not JSON, try tab-separated (Anki text export)
    const lines = content.trim().split('\n');
    return lines.map(line => {
      const fields = line.split('\t');
      return {
        word: fields[0] || '',
        translation: fields[1] || '',
        example: fields[2] || '',
        level: (fields[3] as CEFRLevel) || undefined,
      };
    }).filter(item => item.word && item.translation);
  }
  return [];
}

// Get frequency list for a specific CEFR level
export function getFrequencyList(level: CEFRLevel): Array<{ word: string; translation: string; example: string }> {
  return FREQUENCY_LISTS[level] || [];
}

// Get all frequency lists combined
export function getAllFrequencyLists(): Array<{ word: string; translation: string; example: string; level: CEFRLevel }> {
  const result: Array<{ word: string; translation: string; example: string; level: CEFRLevel }> = [];
  (Object.keys(FREQUENCY_LISTS) as CEFRLevel[]).forEach(level => {
    FREQUENCY_LISTS[level].forEach(item => {
      result.push({ ...item, level });
    });
  });
  return result;
}

// Convert imported data to NewWord format
export function toNewWord(
  item: { word: string; translation: string; example: string; level?: CEFRLevel },
  defaultLevel: CEFRLevel = 'A1'
): Omit<NewWord, 'id' | 'timestamp' | 'status' | 'reviewCount' | 'lastReviewed' | 'nextReview' | 'interval' | 'repetition' | 'easeFactor'> {
  return {
    word: item.word.trim(),
    translation: item.translation.trim(),
    example: item.example?.trim() || '',
    level: item.level || defaultLevel,
  };
}

// Validate vocabulary item
export function validateVocabItem(item: any): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!item.word || typeof item.word !== 'string' || item.word.trim().length === 0) {
    errors.push('Word is required');
  }
  if (!item.translation || typeof item.translation !== 'string' || item.translation.trim().length === 0) {
    errors.push('Translation is required');
  }
  if (item.level && !['A1', 'A2', 'B1', 'B2'].includes(item.level)) {
    errors.push('Level must be A1, A2, B1, or B2');
  }
  if (item.word && item.word.length > 100) {
    errors.push('Word is too long (max 100 chars)');
  }
  if (item.translation && item.translation.length > 200) {
    errors.push('Translation is too long (max 200 chars)');
  }
  if (item.example && item.example.length > 500) {
    errors.push('Example is too long (max 500 chars)');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// Detect CEFR level from word frequency/complexity (simple heuristic)
export function detectLevel(word: string, _translation: string): CEFRLevel {
  // Simple heuristic based on word length and common patterns
  const w = word.toLowerCase();

  // Very common short words -> A1
  if (w.length <= 4 && /^[aeiouáéíóúüñ]+$/.test(w.replace(/[^aeiouáéíóúüñ]/g, ''))) {
    return 'A1';
  }

  // Check against frequency lists
  for (const level of ['A1', 'A2', 'B1', 'B2'] as CEFRLevel[]) {
    if (FREQUENCY_LISTS[level].some(item => item.word.toLowerCase() === w)) {
      return level;
    }
  }

  // Longer words, abstract concepts -> higher levels
  if (w.length > 10 || /^(des|re|in|im|anti|auto|neo|pre|post|sub|super|trans|inter|intra)/.test(w)) {
    return 'B2';
  }
  if (w.length > 7) {
    return 'B1';
  }

  return 'A2';
}