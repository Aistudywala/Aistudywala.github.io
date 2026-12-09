// AIStudyWala curriculum reference data.
// Chapters/topics are NCERT-syllabus based — CBSE and most state boards use
// NCERT textbooks directly or closely follow the same chapter structure.
// For a board/subject combination with no curated chapter list below, the
// generator form falls back to free-text entry so nothing is ever blocked.
window.CURRICULUM = (function () {
  const BOARDS = [
    { code: 'CBSE', name: 'CBSE (NCERT)' },
    { code: 'ICSE', name: 'ICSE / CISCE' },
    { code: 'NIOS', name: 'NIOS' },
    { code: 'AP', name: 'Andhra Pradesh Board (BSEAP)' },
    { code: 'AS', name: 'Assam Board (SEBA / AHSEC)' },
    { code: 'BR', name: 'Bihar Board (BSEB)' },
    { code: 'CG', name: 'Chhattisgarh Board (CGBSE)' },
    { code: 'GA', name: 'Goa Board (GBSHSE)' },
    { code: 'GJ', name: 'Gujarat Board (GSEB)' },
    { code: 'HR', name: 'Haryana Board (BSEH)' },
    { code: 'HP', name: 'Himachal Pradesh Board (HPBOSE)' },
    { code: 'JK', name: 'Jammu & Kashmir Board (JKBOSE)' },
    { code: 'JH', name: 'Jharkhand Board (JAC)' },
    { code: 'KA', name: 'Karnataka Board (KSEEB)' },
    { code: 'KL', name: 'Kerala Board (SCERT Kerala)' },
    { code: 'MP', name: 'Madhya Pradesh Board (MPBSE)' },
    { code: 'MH', name: 'Maharashtra Board (MSBSHSE)' },
    { code: 'MN', name: 'Manipur Board (COHSEM)' },
    { code: 'ML', name: 'Meghalaya Board (MBOSE)' },
    { code: 'MZ', name: 'Mizoram Board (MBSE)' },
    { code: 'NL', name: 'Nagaland Board (NBSE)' },
    { code: 'OD', name: 'Odisha Board (BSE / CHSE Odisha)' },
    { code: 'PB', name: 'Punjab Board (PSEB)' },
    { code: 'RJ', name: 'Rajasthan Board (RBSE)' },
    { code: 'TN', name: 'Tamil Nadu Board (TNBSE / DGE)' },
    { code: 'TS', name: 'Telangana Board (BSE Telangana)' },
    { code: 'TR', name: 'Tripura Board (TBSE)' },
    { code: 'UP', name: 'Uttar Pradesh Board (UPMSP)' },
    { code: 'UK', name: 'Uttarakhand Board (UBSE)' },
    { code: 'WB', name: 'West Bengal Board (WBBSE / WBCHSE)' },
    { code: 'OTHER', name: 'Other / Not listed' }
  ];

  const STREAMS = {
    Science: ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'English', 'Computer Science', 'Physical Education'],
    Commerce: ['Accountancy', 'Business Studies', 'Economics', 'Mathematics', 'English', 'Physical Education'],
    Humanities: ['History', 'Political Science', 'Geography', 'Economics', 'Sociology', 'Psychology', 'English']
  };

  // Shown in place of the usual NCERT subject list when "Competitive Exams"
  // is picked in the Class dropdown (grade value 'COMP'). There is no
  // curated chapter list for these, so Chapter falls back to free-text entry
  // automatically (see getChapters below) — same as any other
  // board/subject combination this file doesn't have a chapter list for.
  const COMPETITIVE_EXAMS = ['Bank Exam', 'NEET', 'IIT', 'JEE', 'SSC', 'UPSC', 'Railway (RRB)', 'CTET / TET', 'CUET', 'GATE'];

  function subjectsForGrade(grade) {
    const g = Number(grade);
    if (g >= 11) return null; // stream-based — use STREAMS
    if (g >= 9) return ['Mathematics', 'Science', 'Social Science', 'English', 'Hindi', 'Information Technology'];
    return ['Mathematics', 'Science', 'Social Science', 'English', 'Hindi', 'Sanskrit', 'Computer Science'];
  }

  // chapters[grade][subject] = [{chapter, topics:[...]}]
  const chapters = {
    6: {
      Mathematics: [
        { chapter: 'Knowing Our Numbers', topics: ['Large numbers', 'Rounding off', 'Roman numerals'] },
        { chapter: 'Whole Numbers', topics: ['Number line', 'Properties of whole numbers'] },
        { chapter: 'Playing with Numbers', topics: ['Factors and multiples', 'Prime and composite numbers', 'HCF and LCM'] },
        { chapter: 'Basic Geometrical Ideas', topics: ['Points, lines, curves'] },
        { chapter: 'Understanding Elementary Shapes', topics: ['Angles', 'Triangles', 'Polygons'] },
        { chapter: 'Integers', topics: ['Negative numbers', 'Addition and subtraction of integers'] },
        { chapter: 'Fractions', topics: ['Types of fractions', 'Comparing fractions'] },
        { chapter: 'Decimals', topics: ['Place value of decimals'] },
        { chapter: 'Data Handling', topics: ['Pictographs', 'Bar graphs'] },
        { chapter: 'Mensuration', topics: ['Perimeter', 'Area'] },
        { chapter: 'Algebra', topics: ['Variables', 'Simple equations'] },
        { chapter: 'Ratio and Proportion', topics: [] },
        { chapter: 'Symmetry', topics: [] }
      ],
      Science: [
        { chapter: 'Food: Where Does It Come From?', topics: [] },
        { chapter: 'Components of Food', topics: ['Nutrients', 'Balanced diet'] },
        { chapter: 'Fibre to Fabric', topics: [] },
        { chapter: 'Sorting Materials into Groups', topics: [] },
        { chapter: 'Separation of Substances', topics: ['Filtration', 'Evaporation', 'Sedimentation'] },
        { chapter: 'Changes Around Us', topics: ['Reversible and irreversible changes'] },
        { chapter: 'Getting to Know Plants', topics: [] },
        { chapter: 'Body Movements', topics: [] },
        { chapter: 'The Living Organisms and Their Surroundings', topics: ['Habitat', 'Adaptation'] },
        { chapter: 'Motion and Measurement of Distances', topics: [] },
        { chapter: 'Light, Shadows and Reflections', topics: [] },
        { chapter: 'Electricity and Circuits', topics: [] },
        { chapter: 'Fun with Magnets', topics: [] },
        { chapter: 'Water', topics: ['Water cycle'] },
        { chapter: 'Air Around Us', topics: [] },
        { chapter: 'Garbage In, Garbage Out', topics: [] }
      ],
      'Social Science': [
        { chapter: 'What, Where, How and When? (History)', topics: [] },
        { chapter: 'From Hunting–Gathering to Growing Food (History)', topics: [] },
        { chapter: 'In the Earliest Cities (History)', topics: ['Harappan civilisation'] },
        { chapter: 'Kingdoms, Kings and an Early Republic (History)', topics: [] },
        { chapter: 'Ashoka, The Emperor Who Gave Up War (History)', topics: [] },
        { chapter: 'The Earth in the Solar System (Geography)', topics: [] },
        { chapter: 'Globe: Latitudes and Longitudes (Geography)', topics: [] },
        { chapter: 'Motions of the Earth (Geography)', topics: ['Rotation', 'Revolution'] },
        { chapter: 'Major Domains of the Earth (Geography)', topics: [] },
        { chapter: 'Major Landforms of the Earth (Geography)', topics: [] },
        { chapter: 'Understanding Diversity (Civics)', topics: [] },
        { chapter: 'What is Government? (Civics)', topics: [] },
        { chapter: 'Panchayati Raj (Civics)', topics: [] },
        { chapter: 'Rural Administration (Civics)', topics: [] }
      ]
    },
    7: {
      Mathematics: [
        { chapter: 'Integers', topics: [] },
        { chapter: 'Fractions and Decimals', topics: [] },
        { chapter: 'Data Handling', topics: ['Mean, median, mode'] },
        { chapter: 'Simple Equations', topics: [] },
        { chapter: 'Lines and Angles', topics: [] },
        { chapter: 'The Triangle and Its Properties', topics: [] },
        { chapter: 'Congruence of Triangles', topics: [] },
        { chapter: 'Comparing Quantities', topics: ['Percentage', 'Profit and loss', 'Simple interest'] },
        { chapter: 'Rational Numbers', topics: [] },
        { chapter: 'Perimeter and Area', topics: [] },
        { chapter: 'Algebraic Expressions', topics: [] },
        { chapter: 'Exponents and Powers', topics: [] },
        { chapter: 'Symmetry', topics: [] },
        { chapter: 'Visualising Solid Shapes', topics: [] }
      ],
      Science: [
        { chapter: 'Nutrition in Plants', topics: ['Photosynthesis'] },
        { chapter: 'Nutrition in Animals', topics: [] },
        { chapter: 'Fibre to Fabric', topics: [] },
        { chapter: 'Heat', topics: ['Temperature', 'Transfer of heat'] },
        { chapter: 'Acids, Bases and Salts', topics: [] },
        { chapter: 'Physical and Chemical Changes', topics: [] },
        { chapter: 'Weather, Climate and Adaptations', topics: [] },
        { chapter: 'Winds, Storms and Cyclones', topics: [] },
        { chapter: 'Soil', topics: [] },
        { chapter: 'Respiration in Organisms', topics: [] },
        { chapter: 'Transportation in Animals and Plants', topics: [] },
        { chapter: 'Reproduction in Plants', topics: [] },
        { chapter: 'Motion and Time', topics: [] },
        { chapter: 'Electric Current and Its Effects', topics: [] },
        { chapter: 'Light', topics: ['Reflection'] },
        { chapter: 'Water: A Precious Resource', topics: [] },
        { chapter: 'Forests: Our Lifeline', topics: [] },
        { chapter: 'Wastewater Story', topics: [] }
      ],
      'Social Science': [
        { chapter: 'Tracing Changes Through a Thousand Years (History)', topics: [] },
        { chapter: 'New Kings and Kingdoms (History)', topics: [] },
        { chapter: 'The Delhi Sultans (History)', topics: [] },
        { chapter: 'The Mughal Empire (History)', topics: [] },
        { chapter: 'Environment (Geography)', topics: [] },
        { chapter: 'Inside Our Earth (Geography)', topics: [] },
        { chapter: 'Our Changing Earth (Geography)', topics: [] },
        { chapter: 'Air (Geography)', topics: [] },
        { chapter: 'On Equality (Civics)', topics: [] },
        { chapter: 'Role of the Government in Health (Civics)', topics: [] },
        { chapter: 'Understanding Media (Civics)', topics: [] },
        { chapter: 'Markets Around Us (Civics)', topics: [] }
      ]
    },
    8: {
      Mathematics: [
        { chapter: 'Rational Numbers', topics: [] },
        { chapter: 'Linear Equations in One Variable', topics: [] },
        { chapter: 'Understanding Quadrilaterals', topics: [] },
        { chapter: 'Practical Geometry', topics: [] },
        { chapter: 'Data Handling', topics: ['Probability basics'] },
        { chapter: 'Squares and Square Roots', topics: [] },
        { chapter: 'Cubes and Cube Roots', topics: [] },
        { chapter: 'Comparing Quantities', topics: ['Compound interest'] },
        { chapter: 'Algebraic Expressions and Identities', topics: [] },
        { chapter: 'Mensuration', topics: ['Surface area and volume'] },
        { chapter: 'Exponents and Powers', topics: [] },
        { chapter: 'Direct and Inverse Proportions', topics: [] },
        { chapter: 'Factorisation', topics: [] }
      ],
      Science: [
        { chapter: 'Crop Production and Management', topics: [] },
        { chapter: 'Microorganisms: Friend and Foe', topics: [] },
        { chapter: 'Synthetic Fibres and Plastics', topics: [] },
        { chapter: 'Materials: Metals and Non-Metals', topics: [] },
        { chapter: 'Coal and Petroleum', topics: [] },
        { chapter: 'Combustion and Flame', topics: [] },
        { chapter: 'Conservation of Plants and Animals', topics: [] },
        { chapter: 'Cell — Structure and Functions', topics: [] },
        { chapter: 'Reproduction in Animals', topics: [] },
        { chapter: 'Reaching the Age of Adolescence', topics: [] },
        { chapter: 'Force and Pressure', topics: [] },
        { chapter: 'Friction', topics: [] },
        { chapter: 'Sound', topics: [] },
        { chapter: 'Chemical Effects of Electric Current', topics: [] },
        { chapter: 'Some Natural Phenomena', topics: ['Lightning', 'Earthquakes'] },
        { chapter: 'Light', topics: [] },
        { chapter: 'Stars and the Solar System', topics: [] },
        { chapter: 'Pollution of Air and Water', topics: [] }
      ],
      'Social Science': [
        { chapter: 'How, When and Where (History)', topics: [] },
        { chapter: 'From Trade to Territory (History)', topics: [] },
        { chapter: 'Ruling the Countryside (History)', topics: [] },
        { chapter: 'Civilising the "Native", Educating the Nation (History)', topics: [] },
        { chapter: 'Resources (Geography)', topics: [] },
        { chapter: 'Land, Soil, Water, Natural Vegetation and Wildlife Resources (Geography)', topics: [] },
        { chapter: 'Mineral and Power Resources (Geography)', topics: [] },
        { chapter: 'Agriculture (Geography)', topics: [] },
        { chapter: 'The Indian Constitution (Civics)', topics: [] },
        { chapter: 'Understanding Secularism (Civics)', topics: [] },
        { chapter: 'Why Do We Need a Parliament? (Civics)', topics: [] },
        { chapter: 'Understanding Laws (Civics)', topics: [] }
      ]
    },
    9: {
      Mathematics: [
        { chapter: 'Number Systems', topics: ['Irrational numbers'] },
        { chapter: 'Polynomials', topics: [] },
        { chapter: 'Coordinate Geometry', topics: [] },
        { chapter: 'Linear Equations in Two Variables', topics: [] },
        { chapter: 'Introduction to Euclid\'s Geometry', topics: [] },
        { chapter: 'Lines and Angles', topics: [] },
        { chapter: 'Triangles', topics: [] },
        { chapter: 'Quadrilaterals', topics: [] },
        { chapter: 'Circles', topics: [] },
        { chapter: 'Heron\'s Formula', topics: [] },
        { chapter: 'Surface Areas and Volumes', topics: [] },
        { chapter: 'Statistics', topics: [] },
        { chapter: 'Probability', topics: [] }
      ],
      Science: [
        { chapter: 'Matter in Our Surroundings', topics: ['States of matter', 'Change of state', 'Evaporation'] },
        { chapter: 'Is Matter Around Us Pure', topics: ['Mixtures', 'Solutions'] },
        { chapter: 'Atoms and Molecules', topics: [] },
        { chapter: 'Structure of the Atom', topics: [] },
        { chapter: 'The Fundamental Unit of Life', topics: ['Cell organelles'] },
        { chapter: 'Tissues', topics: [] },
        { chapter: 'Motion', topics: ['Speed', 'Velocity', 'Acceleration'] },
        { chapter: 'Force and Laws of Motion', topics: ['Newton\'s laws'] },
        { chapter: 'Gravitation', topics: [] },
        { chapter: 'Work and Energy', topics: [] },
        { chapter: 'Sound', topics: [] },
        { chapter: 'Why Do We Fall Ill', topics: [] },
        { chapter: 'Natural Resources', topics: [] },
        { chapter: 'Improvement in Food Resources', topics: [] }
      ],
      'Social Science': [
        { chapter: 'The French Revolution (History)', topics: [] },
        { chapter: 'Socialism in Europe and the Russian Revolution (History)', topics: [] },
        { chapter: 'Nazism and the Rise of Hitler (History)', topics: [] },
        { chapter: 'Forest Society and Colonialism (History)', topics: [] },
        { chapter: 'India — Size and Location (Geography)', topics: [] },
        { chapter: 'Physical Features of India (Geography)', topics: [] },
        { chapter: 'Climate (Geography)', topics: [] },
        { chapter: 'Natural Vegetation and Wildlife (Geography)', topics: [] },
        { chapter: 'Population (Geography)', topics: [] },
        { chapter: 'What Is Democracy? Why Democracy? (Civics)', topics: [] },
        { chapter: 'Constitutional Design (Civics)', topics: [] },
        { chapter: 'Electoral Politics (Civics)', topics: [] },
        { chapter: 'The Story of Village Palampur (Economics)', topics: [] },
        { chapter: 'People as Resource (Economics)', topics: [] },
        { chapter: 'Poverty as a Challenge (Economics)', topics: [] }
      ]
    },
    10: {
      Mathematics: [
        { chapter: 'Real Numbers', topics: [] },
        { chapter: 'Polynomials', topics: [] },
        { chapter: 'Pair of Linear Equations in Two Variables', topics: [] },
        { chapter: 'Quadratic Equations', topics: [] },
        { chapter: 'Arithmetic Progressions', topics: [] },
        { chapter: 'Triangles', topics: [] },
        { chapter: 'Coordinate Geometry', topics: [] },
        { chapter: 'Introduction to Trigonometry', topics: [] },
        { chapter: 'Applications of Trigonometry', topics: [] },
        { chapter: 'Circles', topics: [] },
        { chapter: 'Areas Related to Circles', topics: [] },
        { chapter: 'Surface Areas and Volumes', topics: [] },
        { chapter: 'Statistics', topics: [] },
        { chapter: 'Probability', topics: [] }
      ],
      Science: [
        { chapter: 'Chemical Reactions and Equations', topics: [] },
        { chapter: 'Acids, Bases and Salts', topics: [] },
        { chapter: 'Metals and Non-Metals', topics: [] },
        { chapter: 'Carbon and Its Compounds', topics: [] },
        { chapter: 'Life Processes', topics: ['Nutrition', 'Respiration', 'Circulation'] },
        { chapter: 'Control and Coordination', topics: [] },
        { chapter: 'How Do Organisms Reproduce?', topics: [] },
        { chapter: 'Heredity and Evolution', topics: [] },
        { chapter: 'Light — Reflection and Refraction', topics: [] },
        { chapter: 'The Human Eye and the Colourful World', topics: [] },
        { chapter: 'Electricity', topics: [] },
        { chapter: 'Magnetic Effects of Electric Current', topics: [] },
        { chapter: 'Our Environment', topics: [] }
      ],
      'Social Science': [
        { chapter: 'The Rise of Nationalism in Europe (History)', topics: [] },
        { chapter: 'Nationalism in India (History)', topics: [] },
        { chapter: 'The Making of a Global World (History)', topics: [] },
        { chapter: 'Print Culture and the Modern World (History)', topics: [] },
        { chapter: 'Resources and Development (Geography)', topics: [] },
        { chapter: 'Forest and Wildlife Resources (Geography)', topics: [] },
        { chapter: 'Water Resources (Geography)', topics: [] },
        { chapter: 'Agriculture (Geography)', topics: [] },
        { chapter: 'Minerals and Energy Resources (Geography)', topics: [] },
        { chapter: 'Manufacturing Industries (Geography)', topics: [] },
        { chapter: 'Power Sharing (Civics)', topics: [] },
        { chapter: 'Federalism (Civics)', topics: [] },
        { chapter: 'Political Parties (Civics)', topics: [] },
        { chapter: 'Development (Economics)', topics: [] },
        { chapter: 'Money and Credit (Economics)', topics: [] }
      ]
    },
    11: {
      Physics: [
        { chapter: 'Units and Measurements', topics: [] },
        { chapter: 'Motion in a Straight Line', topics: [] },
        { chapter: 'Motion in a Plane', topics: ['Projectile motion'] },
        { chapter: 'Laws of Motion', topics: [] },
        { chapter: 'Work, Energy and Power', topics: [] },
        { chapter: 'System of Particles and Rotational Motion', topics: [] },
        { chapter: 'Gravitation', topics: [] },
        { chapter: 'Mechanical Properties of Solids', topics: [] },
        { chapter: 'Mechanical Properties of Fluids', topics: [] },
        { chapter: 'Thermal Properties of Matter', topics: [] },
        { chapter: 'Thermodynamics', topics: [] },
        { chapter: 'Waves', topics: [] }
      ],
      Chemistry: [
        { chapter: 'Some Basic Concepts of Chemistry', topics: [] },
        { chapter: 'Structure of Atom', topics: [] },
        { chapter: 'Classification of Elements and Periodicity', topics: [] },
        { chapter: 'Chemical Bonding and Molecular Structure', topics: [] },
        { chapter: 'States of Matter', topics: [] },
        { chapter: 'Thermodynamics', topics: [] },
        { chapter: 'Equilibrium', topics: [] },
        { chapter: 'Redox Reactions', topics: [] },
        { chapter: 'Organic Chemistry — Basic Principles', topics: [] },
        { chapter: 'Hydrocarbons', topics: [] }
      ],
      Biology: [
        { chapter: 'The Living World', topics: [] },
        { chapter: 'Biological Classification', topics: [] },
        { chapter: 'Plant Kingdom', topics: [] },
        { chapter: 'Animal Kingdom', topics: [] },
        { chapter: 'Morphology of Flowering Plants', topics: [] },
        { chapter: 'Cell — The Unit of Life', topics: [] },
        { chapter: 'Cell Cycle and Cell Division', topics: [] },
        { chapter: 'Photosynthesis in Higher Plants', topics: [] },
        { chapter: 'Respiration in Plants', topics: [] },
        { chapter: 'Digestion and Absorption', topics: [] },
        { chapter: 'Breathing and Exchange of Gases', topics: [] }
      ],
      Mathematics: [
        { chapter: 'Sets', topics: [] },
        { chapter: 'Relations and Functions', topics: [] },
        { chapter: 'Trigonometric Functions', topics: [] },
        { chapter: 'Complex Numbers and Quadratic Equations', topics: [] },
        { chapter: 'Linear Inequalities', topics: [] },
        { chapter: 'Permutations and Combinations', topics: [] },
        { chapter: 'Binomial Theorem', topics: [] },
        { chapter: 'Sequences and Series', topics: [] },
        { chapter: 'Straight Lines', topics: [] },
        { chapter: 'Conic Sections', topics: [] },
        { chapter: 'Limits and Derivatives', topics: [] },
        { chapter: 'Statistics', topics: [] },
        { chapter: 'Probability', topics: [] }
      ],
      History: [
        { chapter: 'From the Beginning of Time', topics: [] },
        { chapter: 'Writing and City Life', topics: [] },
        { chapter: 'An Empire Across Three Continents', topics: [] },
        { chapter: 'Nomadic Empires', topics: [] },
        { chapter: 'The Three Orders (Europe)', topics: [] }
      ],
      'Political Science': [
        { chapter: 'Constitution — Why and How?', topics: [] },
        { chapter: 'Rights in the Indian Constitution', topics: [] },
        { chapter: 'Election and Representation', topics: [] },
        { chapter: 'Executive', topics: [] },
        { chapter: 'Legislature', topics: [] },
        { chapter: 'Judiciary', topics: [] },
        { chapter: 'Federalism', topics: [] }
      ],
      Geography: [
        { chapter: 'Geography as a Discipline', topics: [] },
        { chapter: 'The Origin and Evolution of the Earth', topics: [] },
        { chapter: 'Interior of the Earth', topics: [] },
        { chapter: 'Landforms', topics: [] },
        { chapter: 'Climate — Atmosphere Composition and Structure', topics: [] },
        { chapter: 'Water (Oceans)', topics: [] }
      ],
      Accountancy: [
        { chapter: 'Introduction to Accounting', topics: [] },
        { chapter: 'Theory Base of Accounting', topics: [] },
        { chapter: 'Recording of Transactions — I', topics: [] },
        { chapter: 'Recording of Transactions — II', topics: [] },
        { chapter: 'Bank Reconciliation Statement', topics: [] },
        { chapter: 'Trial Balance and Rectification of Errors', topics: [] },
        { chapter: 'Financial Statements', topics: [] }
      ],
      'Business Studies': [
        { chapter: 'Nature and Purpose of Business', topics: [] },
        { chapter: 'Forms of Business Organisation', topics: [] },
        { chapter: 'Private, Public and Global Enterprises', topics: [] },
        { chapter: 'Business Services', topics: [] },
        { chapter: 'Sources of Business Finance', topics: [] }
      ],
      Economics: [
        { chapter: 'Introduction to Statistics for Economics', topics: [] },
        { chapter: 'Collection of Data', topics: [] },
        { chapter: 'Organisation of Data', topics: [] },
        { chapter: 'Presentation of Data', topics: [] },
        { chapter: 'Indian Economy on the Eve of Independence', topics: [] }
      ]
    },
    12: {
      Physics: [
        { chapter: 'Electric Charges and Fields', topics: [] },
        { chapter: 'Electrostatic Potential and Capacitance', topics: [] },
        { chapter: 'Current Electricity', topics: [] },
        { chapter: 'Moving Charges and Magnetism', topics: [] },
        { chapter: 'Magnetism and Matter', topics: [] },
        { chapter: 'Electromagnetic Induction', topics: [] },
        { chapter: 'Alternating Current', topics: [] },
        { chapter: 'Electromagnetic Waves', topics: [] },
        { chapter: 'Ray Optics and Optical Instruments', topics: [] },
        { chapter: 'Wave Optics', topics: [] },
        { chapter: 'Dual Nature of Radiation and Matter', topics: [] },
        { chapter: 'Atoms', topics: [] },
        { chapter: 'Nuclei', topics: [] },
        { chapter: 'Semiconductor Electronics', topics: [] }
      ],
      Chemistry: [
        { chapter: 'Solutions', topics: [] },
        { chapter: 'Electrochemistry', topics: [] },
        { chapter: 'Chemical Kinetics', topics: [] },
        { chapter: 'The d- and f-Block Elements', topics: [] },
        { chapter: 'Coordination Compounds', topics: [] },
        { chapter: 'Haloalkanes and Haloarenes', topics: [] },
        { chapter: 'Alcohols, Phenols and Ethers', topics: [] },
        { chapter: 'Aldehydes, Ketones and Carboxylic Acids', topics: [] },
        { chapter: 'Amines', topics: [] },
        { chapter: 'Biomolecules', topics: [] }
      ],
      Biology: [
        { chapter: 'Reproduction in Organisms', topics: [] },
        { chapter: 'Sexual Reproduction in Flowering Plants', topics: [] },
        { chapter: 'Human Reproduction', topics: [] },
        { chapter: 'Reproductive Health', topics: [] },
        { chapter: 'Principles of Inheritance and Variation', topics: [] },
        { chapter: 'Molecular Basis of Inheritance', topics: [] },
        { chapter: 'Evolution', topics: [] },
        { chapter: 'Human Health and Disease', topics: [] },
        { chapter: 'Microbes in Human Welfare', topics: [] },
        { chapter: 'Biotechnology — Principles and Processes', topics: [] },
        { chapter: 'Organisms and Populations', topics: [] },
        { chapter: 'Ecosystem', topics: [] },
        { chapter: 'Biodiversity and Conservation', topics: [] }
      ],
      Mathematics: [
        { chapter: 'Relations and Functions', topics: [] },
        { chapter: 'Inverse Trigonometric Functions', topics: [] },
        { chapter: 'Matrices', topics: [] },
        { chapter: 'Determinants', topics: [] },
        { chapter: 'Continuity and Differentiability', topics: [] },
        { chapter: 'Application of Derivatives', topics: [] },
        { chapter: 'Integrals', topics: [] },
        { chapter: 'Application of Integrals', topics: [] },
        { chapter: 'Differential Equations', topics: [] },
        { chapter: 'Vector Algebra', topics: [] },
        { chapter: 'Three Dimensional Geometry', topics: [] },
        { chapter: 'Linear Programming', topics: [] },
        { chapter: 'Probability', topics: [] }
      ],
      History: [
        { chapter: 'Bricks, Beads and Bones (Harappan Civilisation)', topics: [] },
        { chapter: 'Kings, Farmers and Towns', topics: [] },
        { chapter: 'Kinship, Caste and Class', topics: [] },
        { chapter: 'Thinkers, Beliefs and Buildings', topics: [] },
        { chapter: 'Through the Eyes of Travellers', topics: [] },
        { chapter: 'Bhakti–Sufi Traditions', topics: [] },
        { chapter: 'Kings and Chronicles — The Mughal Courts', topics: [] },
        { chapter: 'Colonialism and the Countryside', topics: [] },
        { chapter: 'Framing the Constitution', topics: [] }
      ],
      'Political Science': [
        { chapter: 'The Cold War Era', topics: [] },
        { chapter: 'The End of Bipolarity', topics: [] },
        { chapter: 'Globalisation', topics: [] },
        { chapter: 'Challenges of Nation Building (India)', topics: [] },
        { chapter: 'Era of One-Party Dominance', topics: [] },
        { chapter: 'Politics of Planned Development', topics: [] },
        { chapter: 'Rise of Popular Movements', topics: [] }
      ],
      Geography: [
        { chapter: 'Human Geography — Nature and Scope', topics: [] },
        { chapter: 'The World Population', topics: [] },
        { chapter: 'Population Composition', topics: [] },
        { chapter: 'Human Development', topics: [] },
        { chapter: 'Primary Activities', topics: [] },
        { chapter: 'Secondary Activities', topics: [] },
        { chapter: 'Population — India (Distribution, Density, Growth)', topics: [] },
        { chapter: 'Human Settlements', topics: [] }
      ],
      Accountancy: [
        { chapter: 'Accounting for Partnership — Basic Concepts', topics: [] },
        { chapter: 'Reconstitution of a Partnership Firm — Admission', topics: [] },
        { chapter: 'Reconstitution — Retirement/Death of a Partner', topics: [] },
        { chapter: 'Dissolution of Partnership Firm', topics: [] },
        { chapter: 'Accounting for Share Capital', topics: [] },
        { chapter: 'Issue and Redemption of Debentures', topics: [] },
        { chapter: 'Financial Statements of a Company', topics: [] },
        { chapter: 'Analysis of Financial Statements', topics: [] },
        { chapter: 'Cash Flow Statement', topics: [] }
      ],
      'Business Studies': [
        { chapter: 'Nature and Significance of Management', topics: [] },
        { chapter: 'Principles of Management', topics: [] },
        { chapter: 'Business Environment', topics: [] },
        { chapter: 'Planning', topics: [] },
        { chapter: 'Organising', topics: [] },
        { chapter: 'Staffing', topics: [] },
        { chapter: 'Directing', topics: [] },
        { chapter: 'Controlling', topics: [] },
        { chapter: 'Financial Management', topics: [] },
        { chapter: 'Marketing Management', topics: [] }
      ],
      Economics: [
        { chapter: 'Introduction to Macroeconomics', topics: [] },
        { chapter: 'National Income Accounting', topics: [] },
        { chapter: 'Money and Banking', topics: [] },
        { chapter: 'Determination of Income and Employment', topics: [] },
        { chapter: 'Government Budget and the Economy', topics: [] },
        { chapter: 'Balance of Payments', topics: [] },
        { chapter: 'Indian Economic Development — A Historical Perspective', topics: [] }
      ]
    }
  };

  function getSubjects(grade) {
    const g = Number(grade);
    if (g >= 11) return STREAMS;
    return { General: subjectsForGrade(g) };
  }

  function getChapters(grade, subject) {
    const list = (chapters[Number(grade)] || {})[subject];
    return Array.isArray(list) ? list : null;
  }

  return { BOARDS, STREAMS, COMPETITIVE_EXAMS, getSubjects, getChapters };
})();
