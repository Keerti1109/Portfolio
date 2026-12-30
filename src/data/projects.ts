import { personalInfo } from './personalInfo'
import prizes from './prizes.json' with { type: 'json' }

interface Entry {
  title: string
  label: string
  category: string
  year: string
  description: string
  stack: string[]
  sections?: { heading: string; rows: [string, string][] }[]
  github?: string
  live?: string
  demo?: boolean
}

export interface Project extends Entry {
  shortTitle: string
  color: string
  images: string[]
  video?: string
  poster?: string
  tile?: string
}

const web = ['HTML', 'CSS', 'Bootstrap', 'PHP', 'MySQL']
const entries: Entry[] = [
  {
    title: 'Allocator',
    label: 'Web app',
    category: 'Order allocation',
    year: '2025',
    description:
      'I built a web application for allocating inventory to orders. I designed the screens for checking stock, managing orders and reviewing allocations, then wrote the PHP logic that records each allocation in MySQL.',
    stack: web,
    demo: true,
  },
  {
    title: 'Smart Placement',
    label: 'Web app',
    category: 'Student placement management',
    year: '2024',
    description:
      'I built Smart Placement to manage student records and placement activities. I designed responsive screens with Bootstrap and connected them to a MySQL database through PHP.',
    stack: web,
    demo: true,
  },
  {
    title: 'Customer Behavior Analysis',
    label: 'Retail',
    category: 'Retail data analysis',
    year: '2026',
    description:
      'I cleaned and analyzed retail data for more than 180,000 customers. I grouped customers by how much they spent, how often they bought something and which products they preferred. I built interactive Power BI dashboards to show sales trends and help guide marketing decisions.',
    stack: ['Python', 'SQL', 'pandas', 'NumPy', 'Power BI'],
    demo: true,
  },
  {
    title: 'Credit Card Analytics',
    label: 'Finance',
    category: 'Credit card transaction and financial analytics dashboard',
    year: '2026',
    description:
      'I built an interactive Power BI dashboard from transaction and customer data. I streamlined the data processing in Python so stakeholders could track key performance indicators and see how they changed over time.',
    stack: ['Python', 'Power BI'],
    demo: true,
  },
  {
    title: 'Web Development Intern',
    label: 'Experience',
    category: 'CINCHIT Solutions LLP · Belagavi, Karnataka',
    year: 'May – July 2025',
    description:
      'At CINCHIT Solutions, I helped build and maintain web applications. I connected application data to MySQL and worked with teammates to find bugs and improve how the applications worked.',
    stack: ['HTML', 'CSS', 'JavaScript', 'PHP', 'MySQL'],
  },
  {
    title: 'Education',
    label: 'Studies',
    category: personalInfo.location,
    year: '2019 – 2025',
    description:
      'I studied computer applications in Belagavi, completing my MCA at Gogte Institute of Technology in November 2025.',
    stack: [],
    sections: [
      {
        heading: 'Qualifications',
        rows: [
          [
            'Master of Computer Applications (MCA)',
            'Gogte Institute of Technology · Dec 2024 – Nov 2025 · 7.64 CGPA',
          ],
          [
            'Bachelor of Computer Applications (BCA)',
            'KLS Gogte College of Commerce · Jun 2020 – Aug 2023 · 7.76',
          ],
          ['Pre-university course (PUC)', 'Rani Parvathi PU College · Jun 2019 – Apr 2020 · 76.5'],
        ],
      },
    ],
  },
  {
    title: 'Skills & Certifications',
    label: 'Skills',
    category: 'Technical toolkit',
    year: '',
    description:
      'I use PHP and MySQL to build web applications, Python and SQL to prepare data, and Power BI and Excel to explore it.',
    stack: [],
    sections: [
      {
        heading: 'Technical skills',
        rows: [
          ['Programming', 'Python, C, C++, PHP, JavaScript'],
          ['Web development', 'HTML, CSS, JavaScript, PHP, Bootstrap'],
          ['Databases', 'SQL, MySQL, PostgreSQL'],
          ['Data analysis', 'Power BI, Excel, pandas, NumPy'],
          ['AWS fundamentals', 'Amazon S3, EC2, IAM, Athena'],
          ['Development tools', 'VS Code, Jupyter Notebook'],
        ],
      },
      {
        heading: 'Certifications',
        rows: [
          ['Skill Course', 'Power BI Micro Course · AI-Powered Excel Micro Course'],
          ['Cisco', 'REST APIs · Webex Teams'],
          ['NASSCOM – IT-ITeS Sector Skills Council', 'UX Design Foundation'],
        ],
      },
    ],
  },
  {
    title: 'Meet ' + personalInfo.fullName,
    label: 'About me',
    category: personalInfo.role,
    year: '',
    description: personalInfo.bio,
    stack: ['MCA', 'PHP', 'MySQL', 'Python', 'Power BI'],
  },
]
export const ABOUT = entries.length - 1
export const projects: Project[] = entries.map((entry, i) => {
  const [slug, shortTitle, , color] = prizes[i]
  return {
    ...entry,
    shortTitle,
    color,
    images: [i === ABOUT ? import.meta.env.BASE_URL + 'images/animate.png' : import.meta.env.BASE_URL + 'images/' + slug + '.webp'],
    tile: i === ABOUT ? undefined : import.meta.env.BASE_URL + 'images/' + slug + '-tile.webp',
    video: entry.demo ? import.meta.env.BASE_URL + 'videos/' + slug + '.webm' : undefined,
    poster: entry.demo ? import.meta.env.BASE_URL + 'videos/' + slug + '.webp' : undefined,
  }
})
export const numberOf = (i: number) => String(i + 1).padStart(2, '0')
