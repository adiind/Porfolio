
import { TimelineItem } from '../types';
import { TINKERVERSE_LOGO } from '../assets';

export const TIMELINE_DATA: TimelineItem[] = [
  {
    id: "self-xyz",
    lane: 1,
    title: "AI Product Manager (Intern)",
    company: "Self",
    companyUrl: "https://self.xyz",
    headline: "Multi-step AI workflows with human checkpoints.",
    type: "corporate",
    subtype: 'role',
    start: "2026-06-01",
    end: "2026-08-31",
    summary: "Co-prototyped privacy and payments agents with engineers, designing evals, human checkpoints, and clickstream dashboards.",
    bullets: [
      "Co-prototyped agent products in privacy and payments alongside engineers, including Agent Vault and Privacy Agent.",
      "Designed agent workflows, context handling, evaluations, and human-in-the-loop checkpoints, plus dashboards to track progress.",
      "Built a journey-mapping and clickstream reporting setup that handed off clean events to developers and generated dashboards via MCP."
    ],
    logoUrl: "/images/self-mark.svg",
    detailLogoUrl: "/images/self-logo.svg",
    themeColor: "green",
    skills: [
      { label: "AI Product Management", description: "Shaping product specs, behavior, and pitches for AI products." },
      { label: "Agentic Systems", description: "Designing multi-step agent flows and tool handoffs." },
      { label: "AI Evaluation", description: "Setting evals and human checkpoints for reliability and trust." },
      { label: "Hands-on Development", description: "Writing code and prototyping directly alongside engineers." }
    ]
  },
  {
    id: "portfolio-website",
    lane: 2,
    title: "Portfolio V2",
    company: "Personal Project",
    headline: "This site, built with AI coding agents.",
    type: "personal",
    subtype: 'project',
    start: "2025-01-01",
    end: "Present",
    summary: "Building and maintaining this portfolio with AI coding agents.",
    bullets: [
      "Direct Antigravity, Codex, and Claude to build, critique, and test changes across the site.",
      "Verify every update with production builds, desktop and phone checks, and automated browser tests."
    ],
    logoUrl: "/images/portfolio_hero.png",
    imageUrl: "/images/portfolio_projects.png",
    skills: [
      { label: "AI Coding Agents", description: "Directing coding agents from spec through testing." },
      { label: "React + Vite", description: "Frontend app, 3D scenes, and production bundling." },
      { label: "Three.js + WebGL", description: "Custom shaders, lighting, and interactive objects on the cutting mat." }
    ]
  },

  {
    id: "ms-edi",
    lane: 0,
    title: "MS Engineering Design Innovation",
    company: "Northwestern University | Segal Design Institute",
    headline: "4 studio projects with 3 industry partners: JPMorgan Chase, McDonald's, and P&G.",
    type: "education",
    subtype: 'role',
    start: "2025-08-01",
    end: "2027-03-31",
    summary: "Studio-based graduate degree in human-centered design, physical prototyping, and partner-sponsored product work.",
    bullets: [
      "Two-year studio program combining user research, industrial design, interaction design, and engineering.",
      "Work directly with industry sponsors like JPMorgan Chase, McDonald's, and P&G on real briefs.",
      "Go from field interviews and home visits to working physical, hardware, and software prototypes.",
      "Lead Camp EDI prototyping workshops and help run the campus 3D-printing lab as a Bambu Lab Ambassador."
    ],
    logoUrl: "/images/northwestern_wildcats_logo.svg",
    imageUrl: "/images/northwestern_ford.png",
    skills: [
      { label: "User Research", description: "In-home visits, field observations, and interviews." },
      { label: "Interaction Design", description: "Designing flows across screens, hardware, and services." },
      { label: "Rapid Prototyping", description: "Testing ideas early with foam, 3D prints, electronics, and code." },
      { label: "Design Strategy", description: "Turning research findings into clear product decisions." },
      { label: "Physical Computing", description: "Building interactive hardware with microcontrollers and sensors." },
      { label: "Figma", description: "Wireframes, interactive screens, and collaborative design specs." }
    ],
    differentiator: "Code and hardware are faster to build than ever. This program is where I practice deciding what is worth building before I start wiring or coding.",
    featureCards: [
      {
        title: "NUvention: Medical",
        subtitle: "Biodesign · Healthcare Systems · MedTech",
        summary: "Interviewed patients and clinicians to define a real clinical need, then evaluated concepts against FDA and hospital adoption constraints.",
        expandedSummary: "Led a biodesign team from field research to a medical device concept. We interviewed patients, clinicians, and caregivers to write a clear need statement, then screened concepts against FDA pathways, hospital workflows, and engineering feasibility.",
        imageUrl: "/images/nuvention-medical.jpg",
        pills: [
          { label: "Biodesign", description: "Needs-first medical product development." },
          { label: "Clinical Needs", description: "Uncovering workflow gaps with patients and clinicians." },
          { label: "Regulatory Analysis", description: "Checking concepts against FDA pathways and adoption risks." },
          { label: "MedTech Strategy", description: "Weighing clinical value against hospital feasibility." }
        ],
        details: [
          "Interviewed patients, clinicians, and caregivers to find where clinical workflows break down.",
          "Screened and narrowed a list of clinical problems down to one clear need statement.",
          "Checked early concepts against FDA pathways, clinical adoption, and build feasibility.",
          "Built and pitched a medical concept grounded in real hospital constraints."
        ],
        skills: [
          { label: "Stakeholder Interviews", description: "Primary interviews with clinicians, patients, and caregivers." },
          { label: "Needs Finding", description: "Structuring and screening clinical needs." },
          { label: "Regulatory Assessment", description: "Checking FDA pathways and clinical adoption risks." },
          { label: "Concept Validation", description: "Stress-testing concepts against real hospital workflows." }
        ]
      },
      {
        title: "P&G Sponsored Design Project",
        subtitle: "Consumer Research · Packaging Design",
        summary: "Four sprints of home visits, bottle form studies, and central-site testing on a five-person Northwestern EDI team.",
        expandedSummary: "On a five-person Northwestern EDI team sponsored by P&G, we ran 8 in-home visits and two central-site testing rounds. We observed everyday hair care routines, turned what we saw into functional and emotional needs, built 3D-printed form studies, and tested them with participants. Final design details are under NDA.",
        pills: [
          { label: "Design Strategy", description: "Finding room to improve everyday consumer products." },
          { label: "User Research", description: "In-home visits and central-site testing." },
          { label: "Prototyping", description: "3D-printed bottle and dispenser form studies." },
          { label: "Consumer Insights", description: "Observing real habits instead of relying on recall." }
        ],
        details: [
          "Ran 8 in-home visits and two central-site testing rounds on a five-person team.",
          "Grouped observed routines, handling habits, and storage friction into design requirements.",
          "Sketched and 3D-printed blank form studies so participants could compare grip and dispensing directly.",
          "Iterated on the packaging direction from participant and sponsor feedback."
        ],
        imageUrl: "/images/pg-design-project.jpg",
        projectId: "pg-haircare",
        skills: [
          { label: "Design Strategy", description: "Finding room to improve everyday consumer products." },
          { label: "User Research", description: "In-home visits and central-site testing." },
          { label: "Rapid Prototyping", description: "3D-printed physical form studies." },
          { label: "Design for Manufacturing", description: "Working inside real packaging and production limits." }
        ]
      },
      {
        title: "FamilySync – JPMorgan Chase Service Design Concept",
        subtitle: "Service Design · Agentic Payments",
        summary: "A caregiver coordination service designed with JPMorgan Chase, where an agent handles logistics and a person approves every handoff.",
        expandedSummary: "In a Northwestern EDI studio with JPMorgan Chase, we designed a caregiver coordination and payments service for days when a child gets sick at school. We mapped handoffs between parents, grandparents, calendars, and grocery orders, then tested where an agent should act and where a person must approve.",
        imageUrl: "/images/familysync_jpmorgan_chase.webp",
        projectId: "familysync-jpmorgan",
        pills: [
          { label: "Service Design", description: "Mapping people, tools, and handoffs across an afternoon." },
          { label: "Agentic Systems", description: "Clear permission and approval rules for delegated tasks." },
          { label: "Family Finance", description: "Connecting care logistics with shared payments and trust." }
        ],
        details: [
          "Mapped pickup, calendar, grocery, and payment handoffs when a child's day changes suddenly.",
          "Designed the sub-agent flow for recipes, Instacart carts, and payment approval.",
          "Tested auto-approval rules with caregivers and moved to explicit confirmation on every payment."
        ]
      },
      {
        title: "McDonald's – Squad Up Group Ordering",
        subtitle: "Interaction Design · Group Ordering",
        summary: "A group-ordering flow designed with McDonald's from 4 site observations, 8 interviews, and 22 survey responses.",
        expandedSummary: "In a Northwestern EDI studio with McDonald's, we studied how groups of teens order together between events using 4 site observations, 8 interviews, and 22 survey responses. We prototyped a shared-order flow where everyone adds their own items, sees who is ready, and pays for themselves or a friend.",
        imageUrl: "/images/mcdonalds_order.webp",
        projectId: "mcdonalds-interaction-design",
        pills: [
          { label: "Interaction Design", description: "Designing shared-cart and participant flows." },
          { label: "Group Coordination", description: "Taking the ordering and payment load off one person." },
          { label: "Prototyping", description: "Building and testing invite, cart, pay, and pickup screens." }
        ],
        details: [
          "Designed the invite, join, personal-bag, and shared-order screens.",
          "Kept each person's items and ready status visible before checkout.",
          "Built flexible payment options so anyone can pay for themselves or cover a friend."
        ]
      }
    ]
  },
  {
    id: "zomato",
    lane: 1,
    title: "Senior Product Analyst",
    company: "Zomato",
    headline: "Home screen analytics: ~10M daily users, ~80% of orders start there.",
    type: "corporate",
    subtype: 'role',
    start: "2024-10-01",
    end: "2025-07-31",
    summary: "Analytics for the home screen of India's largest food delivery app.",
    bullets: [
      "Worked on Zomato's Homepage & Search team, where roughly 80% of orders start across ~10M daily users.",
      "Partnered with product, engineering, and design on layout, listing sizes, module order, and search ranking.",
      "Used clickstream data to trace how people scrolled, searched, abandoned, or placed an order.",
      "Audited ML ranking outputs against real user behavior and fed gaps back to the ranking team.",
      "Set up same-day experiment reads so product and design could ship changes in hours instead of waiting for weekly decks."
    ],
    logoUrl: "https://upload.wikimedia.org/wikipedia/commons/7/75/Zomato_logo.png",
    imageUrl: "/images/zomato_eternal.jpg",
    themeColor: 'red',
    skills: [
      { label: "Clickstream Analytics", description: "Tracing user paths from scroll to click to order." },
      { label: "A/B Testing", description: "Testing UI and ranking changes side by side." },
      { label: "Search Ranking", description: "Comparing ML ranking predictions against real ordering behavior." },
      { label: "Homepage Redesigns", description: "Shipped 2+ major homepage and search updates." }
    ],
    differentiator: "Zomato taught me how to make product and design calls in hours, backed by live user behavior instead of guesswork.",
    featureCards: [
      {
        title: "Homepage & Search Performance",
        subtitle: "Senior Product Analyst",
        summary: "Measured how homepage layout and search ranking changes affected discovery and orders across ~10M daily users.",
        expandedSummary: "Used clickstream data to see how people scrolled, searched, and picked restaurants across Zomato's home screen. Those reads guided layout, card size, and module order changes. I also worked with the ML ranking team to spot where predicted suggestions missed what diners actually wanted and helped tune the ranking logic.",
        pills: [
          { label: "Clickstream Analytics", description: "Tracing paths from scroll to click to order." },
          { label: "A/B Testing", description: "Comparing live UI and ranking versions." },
          { label: "CTR Analysis", description: "Measuring how often people click a module after seeing it." },
          { label: "Ranking Logic", description: "Checking whether sorted results match real user intent." }
        ],
        details: [
          "Found high-performing modules and cut visual clutter that caused people to scroll past without clicking.",
          "Backed homepage layout and ranking changes with experiment data.",
          "Built same-day experiment reads so PMs and designers could decide quickly."
        ],
        skills: [
          { label: "Clickstream Analytics", description: "Full-path behavior tracking for UI decisions." },
          { label: "A/B Testing", description: "Experiment setup and live reads." },
          { label: "ML-Model Feedback", description: "Feeding behavior gaps back into search ranking." },
          { label: "UI Behavior Analysis", description: "Reading intent from clicks, scrolls, and exits." }
        ],
        imageUrl: "/images/zomato_homepage.png"
      },
      {
        title: "Friends' Recommendations",
        subtitle: "Lead Analyst",
        summary: "Led analytics for a founder-sponsored social-proof feature built on a social graph spanning one billion contacts.",
        expandedSummary: "Measured how seeing a friend's order affected trust, restaurant choice, and repeat orders across a social graph of roughly one billion contacts. I took analytics from early prototypes through launch, testing UI variants, placement, and rollout cohorts with product and design.",
        pills: [
          { label: "Social Proof", description: "How seeing a friend's order changes what someone picks." },
          { label: "Social Graph", description: "Mapping connected users and shared ordering habits." },
          { label: "Influence Patterns", description: "Tracking when one person's order triggers a friend's." },
          { label: "Cohort Behavior", description: "Comparing connected and unconnected user groups over time." }
        ],
        imageUrl: "/images/zomato_friends.png",
        details: [
          "Helped decide when and where friend badges should appear on listings.",
          "Tracked how restaurant choices spread across connected groups."
        ],
        skills: [
          { label: "Social-Graph Analytics", description: "Analyzing connected networks and influence." },
          { label: "Behavioral Segmentation", description: "Grouping users by ordering habits." },
          { label: "Feature Prioritization", description: "Testing and ranking UI variants by lift." },
          { label: "Product Collaboration", description: "Working directly with PMs and designers from prototype to launch." }
        ],
        projectLinks: [
          { label: "ImpactOnNet Article", url: "https://www.impactonnet.com/more-from-impact/zomato-launches-recommendations-from-friends-feature-9479.html" },
          { label: "MediaNama Article", url: "https://www.medianama.com/2025/10/223-loved-by-friends-feature-zomato-private-food-choices-public-data/" }
        ]
      },
      {
        title: "Food Rescue",
        subtitle: "Lead Product Analyst",
        summary: "Cancelled orders offered at a discount to nearby customers so hot meals get eaten instead of thrown away.",
        expandedSummary: "When a customer cancelled a prepared order, Food Rescue offered that sealed meal to nearby diners at a discount. I ran pricing and elasticity experiments across cuisines, times of day, and user groups to set what discount to show, to whom, and for how long, along with anti-fraud rules so people couldn't game cancellations.",
        pills: [
          { label: "Sell-Through", description: "Share of cancelled meals claimed before expiring." },
          { label: "Price Elasticity", description: "How discount size changes claim rate by cuisine and time." },
          { label: "Eligibility Rules", description: "Deciding which orders appear and blocking self-cancel abuse." },
          { label: "Discount Depth", description: "Finding the right price drop to move a meal fast." }
        ],
        details: [
          "Helped cut food waste from cancelled orders by roughly 50% across India.",
          "Recovered revenue from freshly cooked meals that would otherwise be discarded."
        ],
        skills: [
          { label: "Pricing Analytics", description: "Setting discount tiers from live experiment data." },
          { label: "Elasticity Testing", description: "Measuring price sensitivity across cuisines and times." },
          { label: "Anti-Fraud Rules", description: "Stopping cancellation abuse while keeping offers fast." }
        ],
        imageUrl: "/images/food_rescue.png",
        projectLinks: [
          { label: "Zomato Blog", url: "https://www.zomato.com/blog/food-rescue/" },
          { label: "Green Queen Article", url: "https://www.greenqueen.com.hk/zomato-food-rescue-waste-climate-conscious-delivery-india/" }
        ]
      }
    ],
    caseStudy: {
      title: "Food Rescue",
      summary: "Redirecting cancelled orders to nearby diners at a discount so freshly cooked meals don't go to waste.",
      thumbnailUrl: "https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Food/Leafy%20Green.png",
      imageUrl: "/images/food_rescue.png",
      themeColor: 'red',
      slides: [
        {
          type: 'cover',
          title: 'Food Rescue',
          content: {
            subtitle: "Real-time cancelled-order recovery on India's largest food delivery app",
            description: 'Letting nearby diners claim freshly cooked, sealed meals from cancelled orders at a discount instead of throwing them away.',
            role: 'Adi Agarwal · Lead Product Analyst'
          }
        },
        {
          type: 'problem',
          title: 'The problem',
          content: {
            stat: 'Zomato saw ~400,000 cancellations a month, leaving freshly cooked, perfectly edible meals thrown away.',
            stakeholders: [
              { name: 'Restaurants', icon: 'plate', points: ['Lost food cost and revenue on meals already cooked.', 'Took the hit whenever cancellations spiked.'] },
              { name: 'Delivery Partners', icon: 'bike', points: ['Lost time and fuel on mid-route cancellations.', 'Earned less per shift from wasted trips.'] },
              { name: 'Customers', icon: 'user', points: ['Genuine customers lost money on partial refunds.', 'A small group gamed cancellation timing, adding to waste.'] }
            ]
          }
        },
        {
          type: 'solution',
          title: 'How it works',
          content: {
            steps: [
              { title: 'Order cancelled', desc: 'As soon as a prepared order cancels, it goes live to nearby diners, skipping the person who cancelled and their immediate neighbors.' },
              { title: 'Rider rerouted', desc: 'The offer expands outward along the rider’s route to find the closest buyer, and the rider is paid in full for the detour.' },
              { title: 'Meal rescued', desc: 'A nearby diner gets a hot, sealed meal in minutes at a steep discount because it is already cooked and already on the road.' }
            ]
          }
        },
        {
          type: 'impact',
          title: 'Media Coverage',
          content: {
            quotes: [
              { text: "Zomato has a new plan to stop food wastage, and how this 'Flash Sale' is good news for users.", source: "Times of India" },
              { text: "Zomato launches 'Rescue' service to combat food wastage. How does it work?", source: "NDTV" },
              { text: "Zomato introduces Food Rescue initiative to reduce food wastage.", source: "Verdict Foodservice" }
            ],
            articles: [
              {
                title: "Food Rescue — Zomato's initiative to cut food waste",
                source: "Zomato Blog",
                url: "https://www.zomato.com/blog/food-rescue/"
              },
              {
                title: "Zomato Food Rescue: Climate-Conscious Delivery in India",
                source: "Green Queen",
                url: "https://www.greenqueen.com.hk/zomato-food-rescue-waste-climate-conscious-delivery-india/"
              }
            ]
          }
        }
      ]
    }
  },
  {
    id: "jarvis-competition",
    lane: 2,
    title: "Jarvis Assistant",
    company: "Top 10 Finalist · ASEAN-wide Edge AI & IoT Challenge",
    companyUrl: "https://circuitdigest.com/tags/iot-and-edge-ai-electronics-design-contest-2024",
    headline: "Voice-controlled smart-home assistant built from scratch.",
    type: "competition",
    subtype: 'role',
    start: "2024-11-01",
    end: "2024-11-30",
    summary: "Top-10 DIY local voice assistant built with a Maixduino, PIR motion sensor, and MQTT.",
    bullets: [
      "Selected in the Top 10 of the Circuit Digest & DigiKey Edge AI and IoT Challenge open across ASEAN countries.",
      "Combined local voice recognition, PIR motion wake, and Home Assistant control over MQTT.",
      "Designed and 3D-printed a custom case and open-sourced the code and CAD files."
    ],
    videoUrl: "https://www.youtube.com/watch?v=3aCWb3PsAQs",
    skills: [
      { label: "Edge AI", description: "On-device voice command recognition with no cloud." },
      { label: "3D Printing", description: "Custom enclosure designed and printed for the board and sensors." },
      { label: "IoT", description: "Connecting local hardware triggers to smart-home devices." },
      { label: "Maixduino", description: "Microcontroller board with onboard neural-network acceleration." },
      { label: "MQTT", description: "Fast local messaging between Jarvis and Home Assistant." },
      { label: "Home Assistant", description: "Local home automation hub controlling lights and appliances." },
      { label: "C++", description: "Firmware written for the Maixduino and ESP32." },
      { label: "Arduino", description: "Board programming and custom voice-library tweaks." }
    ],
    projectLinks: [
      { label: "GitHub", url: "https://github.com/adiind/diy-jarvis" },
      { label: "Circuit Digest", url: "https://circuitdigest.com/microcontroller-projects/voice-controlled-smart-home-assistant" }
    ],
    extendedDescription: `Jarvis is an open-source smart-home assistant I built for my room: walk up and it wakes, listens for a voice command, and sends it over MQTT to Home Assistant. It placed in the Top 10 of the ASEAN-wide Edge AI & IoT Challenge hosted by Circuit Digest and DigiKey.

The display version of the Maixduino board was out of stock, so I used its four onboard LEDs plus an MQTT-connected LED strip on the wall for feedback instead. A PIR motion sensor wakes Jarvis when someone walks up, an ESP32 handles Wi-Fi to Home Assistant, and all voice recognition runs locally on the board.

I wrote the firmware in Arduino C++, released an updated version of the voice library, and 3D-printed a custom enclosure for the electronics. Under the contest deadline I focused on shipping a complete, working open-source build rather than polishing every edge case.`
  },

  {
    id: "udaan",
    lane: 1,
    title: "Product Analyst",
    company: "Udaan",
    headline: "Supply-chain and marketplace analytics across India.",
    type: "corporate",
    subtype: 'role',
    start: "2023-02-01",
    end: "2024-09-30",
    summary: "Built real-time supply-chain reporting for 1,000+ stakeholders and led product analytics for Wondermart and Percept Insights.",
    bullets: [
      "Owned procurement and stock-availability reporting for 1,000+ people across product, central ops, warehousing, catalog, pricing, and CX.",
      "Built supply-chain tools for single-city pilots first, then scaled them nationwide across FMCG, pharma, and food.",
      "Replaced manual weekly decks with live dashboards so warehouse and ops teams could fix stockouts right away.",
      "Founding analyst for Percept Insights, an internal Mixpanel-style analytics platform also adopted by external partner teams.",
      "Sole analyst and acting PM for Wondermart (mobile-first B2C commerce), running weekly reviews with engineers and prioritizing features from funnel and retention data."
    ],
    logoUrl: "https://upload.wikimedia.org/wikipedia/commons/1/1c/Udaanlogo.png",
    imageUrl: "/images/udaan_id.jpg",
    themeColor: 'orange',
    skills: [
      { label: "Supply Chain", description: "Tracking procurement, warehousing, and stock availability." },
      { label: "Marketplace", description: "Pricing, catalog health, and buyer-seller ops." },
      { label: "Product Analytics", description: "Using funnels, cohorts, and clickstream data to shape features." },
      { label: "Internal Tools", description: "Building self-serve dashboards teams use every day." }
    ],
    differentiator: "Working on both marketplace operations and warehouse-ownership pilots showed me how shifting supply risk changes every metric and workflow.",
    featureCards: [
      {
        title: "Nationwide Availability & JIT Vendor Performance",
        subtitle: "Analytics Owner",
        summary: "Built live SKU availability and vendor reliability tracking so teams could automate reorders instead of chasing suppliers by phone.",
        expandedSummary: "Pulled SKU availability, catalog health, pricing accuracy, and vendor performance into one live view. Traced avoidable stockouts back to broken catalog entries and vendor minimum-order rules (MOQs), then worked with procurement and ops to tune reorder logic by SKU, vendor, and city.",
        pills: [
          { label: "SKU", description: "A single product variant tracked and reordered on its own." },
          { label: "Availability", description: "Whether an item is actually in stock and buyable right now." },
          { label: "MOQ", description: "Minimum order quantity rules that can block reorders and cause stockouts." },
          { label: "JIT Supply", description: "Ordering inventory only when demand arrives, lowering holding costs with tighter timing." },
          { label: "Warehousing", description: "Stocking items ahead of demand to speed up delivery and buffer supply gaps." }
        ],
        imageUrl: "/images/udaan_supply_chain.png",
        details: [
          "Automated reorder triggers that used to depend on daily manual calls.",
          "Defined the availability KPIs adopted by operations leadership."
        ],
        skills: [
          { label: "SQL", description: "Writing queries and data pipelines across large inventory tables." },
          { label: "Real-Time Dashboards", description: "Hourly views matched to live warehouse activity." },
          { label: "Metric Definition", description: "Standardizing how teams measure stock health and lost sales." },
          { label: "Workflow Automation", description: "Turning manual daily checks into rule-based triggers." }
        ]
      },
      {
        title: "Wondermart (Mobile-First B2C Commerce)",
        subtitle: "Sole Analyst & Acting PM",
        summary: "Tracked funnel drop-offs and repeat orders, and ran weekly roadmap reviews with engineers and leadership.",
        expandedSummary: "As Wondermart's only analyst (and acting PM), I owned feature analytics and ran weekly reviews with the dev team. Funnel and retention data shaped checkout fixes, repeat-order incentives, homepage listings, deal placement, and which SKUs we stocked during national expansion.",
        pills: [
          { label: "Customer Segmentation", description: "Grouping shoppers by repeat habits to guide features." },
          { label: "Retention", description: "How many customers come back after their first order." },
          { label: "Clickstream Events", description: "Tracking exact in-app taps instead of just screen views." },
          { label: "Repeat Orders", description: "Recurring baskets that show whether essentials stick." }
        ],
        imageUrl: "/images/udaan_wondermart.png",
        details: [
          "Ran weekly roadmap prioritization with the engineering team.",
          "Fixed checkout and listing drop-offs found in funnel data."
        ],
        skills: [
          { label: "Funnel Analytics", description: "Pinpointing where shoppers drop off between browse and checkout." },
          { label: "Product Prioritization", description: "Weighing user impact against engineering effort each week." },
          { label: "UX Diagnostics", description: "Turning clickstream drop-offs into concrete UI fixes." }
        ]
      },
      {
        title: "Percept Insights (Analytics Platform)",
        subtitle: "Founding Analyst",
        summary: "Built reusable dashboard templates and trained product and ops teams to answer their own data questions.",
        expandedSummary: "Helped create Percept Insights, an internal Mixpanel-style analytics tool also used by partner teams. I built the starter dashboards, tested early releases hands-on, prioritized missing features from real usage gaps, and trained PMs, ops, and CX teams to pull their own numbers without waiting on an analyst.",
        pills: [
          { label: "Self-Serve Dashboards", description: "Templates that let teams check numbers without filing a ticket." },
          { label: "Team Training", description: "Hands-on onboarding for PMs, ops, and CX teams." },
          { label: "Product Testing", description: "Catching usability gaps as the platform's first heavy user." },
          { label: "Direct Ownership", description: "Putting live data straight into product reviews." }
        ],
        imageUrl: "/images/udaan_percept.png",
        details: [
          "Built reusable dashboard layouts adopted across product teams.",
          "Trained non-technical teammates to slice funnels and cohorts on their own."
        ],
        skills: [
          { label: "Platform Building", description: "Designing reusable analytics tools for multiple teams." },
          { label: "Team Onboarding", description: "Helping non-analysts use event data independently." },
          { label: "Product Feedback", description: "Turning daily friction into clear platform specs." }
        ]
      }
    ],
    caseStudy: {
      title: "Unified Procurement Reporting",
      summary: "India-wide procurement reporting rebuilt after Udaan merged its supply chain verticals.",
      thumbnailUrl: "https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Objects/Bar%20Chart.png",
      themeColor: 'orange',
      slides: [
        {
          type: 'cover',
          title: 'Unified Procurement Reporting',
          content: {
            subtitle: "Dashboard system for Udaan's B2B supply chain",
            description: 'Hourly nationwide procurement reporting rebuilt after Udaan merged its supply chain.',
            role: 'Adi Agarwal · Product Analyst'
          }
        },
        {
          type: 'problem-statement',
          title: 'Context & Challenge',
          content: {
            context: 'When Udaan merged its supply chain verticals, the old reporting broke down under conflicting KPIs, broken links, and manual spreadsheets.',
            painPoints: [
              { title: 'Fragmented visibility', desc: 'Thousands of SKUs across 50 regions were tracked in incompatible spreadsheets.' },
              { title: 'No shared baseline', desc: 'Directors and warehouse teams were reading different numbers for stock health and lost sales.' }
            ],
            challenges: [
              'How do we align FMCG, pharma, and pulses under one set of KPIs?',
              'How do we build one view that works for both directors and warehouse teams?',
              'How do we refresh fast enough for hourly warehouse decisions?'
            ]
          }
        },
        {
          type: 'process-role',
          title: 'Strategy',
          content: {
            goals: ['One KPI language', 'FMCG, Pharma & Pulses', 'Top-down drilling', 'Bottom-up daily use', 'Hourly refresh'],
            role: [
              { title: 'Align definitions', desc: 'Interviewed directors and PMs to agree on what "availability" and "GMV impact" meant, then wrote one shared SQL definition.' },
              { title: 'Build data pipelines', desc: 'Created 7 asynchronous SQL ETL pipelines for fast, low-cost hourly refreshes.' },
              { title: 'Redesign dashboards', desc: 'Rebuilt all three dashboards in Power BI with shared navigation and clear visual cues.' },
              { title: 'Move off Data Studio', desc: 'Migrated from Google Data Studio to Power BI and tuned refresh triggers to warehouse schedules.' }
            ]
          }
        },
        {
          type: 'system-architecture',
          title: 'How it ran',
          content: {
            features: [
              { title: 'Daily standups', desc: 'All three dashboards became the morning standup view for regional pods, replacing static Excel exports.' },
              { title: 'Hourly backbone', desc: '7 async ETL pipelines refreshed every hour to stay in step with warehouse inbound stock.' },
              { title: 'Smaller teams, same reach', desc: 'After restructuring cut ops headcount to 10%, small pods used these live views to keep national procurement running.' }
            ],
            visualCues: [
              { name: 'Pacman', context: 'Pulses' },
              { name: 'Mario', context: 'FMCG' },
              { name: 'Sonic', context: 'Pharma' }
            ]
          }
        },
        {
          type: 'outcomes',
          title: 'Outcomes',
          content: {
            kpis: [
              { name: 'Availability %', def: 'In-Stock SKUs / Total SKUs', purpose: 'Measures live stock health' },
              { name: 'GMV Impact %', def: "Availability × weighted average of last month's GMV", purpose: 'Shows the sales impact of stockouts' }
            ],
            highlights: [
              'National overview with Hero SKUs called out up front',
              'Live refresh timestamp always visible',
              'Top-center filters for fast regional slicing',
              'SKU-level tables ready to export to Excel'
            ]
          }
        },
        {
          type: 'reflection',
          title: 'Reflection',
          content: {
            points: [
              'It started as a data cleanup task.',
              'Leadership reviews began in the dashboards.'
            ]
          }
        }
      ]
    }
  },
  {
    id: "schmooze",
    lane: 1,
    title: "Product and Growth Analyst",
    company: "Schmooze",
    headline: "Zero-to-one analytics for a meme-based dating app.",
    type: "corporate",
    subtype: 'role',
    start: "2022-10-01",
    end: "2022-12-31",
    summary: "Pre-PMF analytics at a seed-stage dating app built around meme-based matching.",
    bullets: [
      "Second analyst hired, working across product, growth, and user behavior.",
      "Built the first top-down dashboards for managing meme creators.",
      "Tested early product changes and watched user sessions to see where the concept had real traction."
    ],
    logoUrl: "/images/schmooze_logo.png",
    imageUrl: "/images/schmooze_team.jpg",
    differentiator: "Pre-PMF analytics is messy: the data is incomplete, experiments move fast, and you often learn more from watching 20 real sessions than building a fancy model.",
    skills: [
      { label: "Experimentation", description: "Balancing new product bets against what already retains users." },
      { label: "Session Analysis", description: "Watching individual user sessions to spot real friction." },
      { label: "V0 Dashboards", description: "First directional dashboards built from scratch." },
      { label: "Mixpanel", description: "Event tracking for early funnels and retention." }
    ]
  },
  {
    id: "snapdeal",
    lane: 1,
    title: "Data Analyst · Ads & Supply Infrastructure",
    company: "Snapdeal",
    headline: "Seller ads analytics (+14% revenue) and first-party warehouse pipelines.",
    type: "corporate",
    subtype: 'role',
    start: "2020-06-01",
    end: "2022-09-30",
    summary: "Automated warehouse forecasting and ran seller ad experiments that grew seller ad revenue by 14%.",
    bullets: [
      "Built data pipelines for Snapdeal's move into first-party products and in-house warehousing.",
      "Automated warehouse demand forecasting and replenishment purchasing.",
      "Owned seller ad analytics across CPC, CPT, and banner placements, including finance reconciliations.",
      "Ran A/B tests and ad optimizations that helped grow seller ad revenue by 14%."
    ],
    skills: [
      { label: "Ad-Tech Analytics", description: "Measuring and tuning seller ad formats and pricing." },
      { label: "Revenue Attribution", description: "Tying ad clicks and impressions back to real orders." },
      { label: "Supply Chain", description: "Forecasting demand and replenishment for new warehouses." },
      { label: "Data Pipelines", description: "Automated SQL pipelines for billing and inventory." }
    ],
    differentiator: "Splitting my time between seller ad monetization and brand-new warehouse infrastructure taught me how revenue targets and physical fulfillment push against each other.",
    award: {
      title: "Above and Beyond",
      summary: "Awarded for work on the seller ad-tech revenue optimization project.",
      icon: "trophy"
    },
    featureCards: [
      {
        title: "Seller Ads Intelligence System",
        subtitle: "Analytics Owner",
        summary: "Owned seller ad pipelines, pricing analysis, and finance reconciliations across CPC, CPT, and banner ads, helping lift ad revenue by 14%.",
        expandedSummary: "Owned the data pipelines and reporting behind Snapdeal's seller advertising products across CPC, CPT, and banner placements. I tracked performance beyond basic click-through rates, audited seller billing pipelines with the finance team, and ran pricing and placement experiments that helped increase seller ad revenue by 14%.",
        pills: [
          { label: "CPC", description: "Cost Per Click: sellers pay when a shopper clicks their ad." },
          { label: "CPT", description: "Cost Per Transaction: sellers pay a fee only when an item sells." },
          { label: "Banner Ads", description: "Featured visual placements on the homepage and category pages." }
        ],
        imageUrl: "/images/snapdeal_ads.png",
        details: [
          "Owned the data pipelines behind seller ad reporting and billing.",
          "Tracked conversion and revenue impact instead of stopping at click-through rate.",
          "Compared pricing and return across CPT, CPC, and banner placements.",
          "Maintained the pipelines that billed individual sellers and audited them with finance."
        ],
        skills: [
          { label: "SQL", description: "Querying ad logs, order attribution, and billing tables." },
          { label: "Revenue Attribution", description: "Tying seller ad spend directly to orders." },
          { label: "A/B Testing", description: "Testing placement and pricing tweaks." },
          { label: "Pricing Analytics", description: "Comparing seller return across ad formats." }
        ]
      },
      {
        title: "First-Party Warehousing Setup",
        subtitle: "Analytics Owner",
        summary: "Built demand forecasting, replenishment logic, and stock visibility for Snapdeal's first owned warehouses.",
        expandedSummary: "Supported Snapdeal's first move from pure third-party sellers into owned inventory and in-house warehousing. I built the data pipelines for demand forecasting, automated purchase replenishment, and SKU-level stock visibility across warehouses.",
        pills: [
          { label: "Warehousing", description: "Tracking stock levels and movement across owned fulfillment centers." },
          { label: "Procurement", description: "Automated purchasing and supplier reorder logic." },
          { label: "Inventory", description: "SKU-level availability and turnover tracking." }
        ],
        imageUrl: "/images/snapdeal_warehousing.png",
        details: [
          "Built analytics for Snapdeal's first owned-inventory rollout.",
          "Automated demand forecasting and warehouse replenishment orders.",
          "Tracked SKU availability and fulfillment bottlenecks across warehouses."
        ],
        skills: [
          { label: "Forecasting", description: "Estimating SKU demand for warehouse reorders." },
          { label: "Inventory Analytics", description: "Tracking stock turnover, aging, and stockouts." },
          { label: "Operational Dashboards", description: "Daily views for procurement and warehouse teams." }
        ]
      }
    ],
    logoUrl: "https://upload.wikimedia.org/wikipedia/commons/1/12/Snapdeal-Logo.png",
    imageUrl: "/images/snapdeal_id.jpg"
  },
  {
    id: "tinkerverse",
    lane: 2,
    title: "Creator",
    company: "Tinker Verse",
    headline: "My lab for hardware and AI builds.",
    type: "personal",
    subtype: 'role',
    start: "2024-02-01",
    end: "Present",
    summary: "My personal workshop for IoT hardware, robotics, 3D-printed prototypes, and AI tools.",
    bullets: [
      "Jarvis: local voice-controlled smart-home assistant.",
      "Plotter: speech-to-draw CNC machine.",
      "Zero: my personal voice-and-chat AI assistant with memory and home automation."
    ],
    logoUrl: TINKERVERSE_LOGO,
    projects: [
      {
        id: "zero-my-ai",
        title: "Zero",
        description: "My personal voice and chat AI assistant with three memory stores, Home Assistant control, coding handoffs, and a bug/feature loop.",
        imageUrl: "/images/zero_hero_banner.png",
        tags: ["Second Brain", "Voice + Chat", "Codex", "Memory"]
      },
      {
        id: "jarvis",
        title: "Jarvis Home Assistant",
        description: "A local voice-controlled smart-home box built with a Maixduino, PIR motion sensor, and MQTT for Home Assistant.",
        imageUrl: "https://img.youtube.com/vi/3aCWb3PsAQs/maxresdefault.jpg",
        videoUrl: "https://www.youtube.com/watch?v=3aCWb3PsAQs",
        tags: ["IoT", "Edge AI", "C++"],
        link: "https://github.com/adiind/diy-jarvis"
      },
      {
        id: "plotter",
        title: "Voice Plotter",
        description: "A machine that turns spoken words into physical pen drawings.",
        imageUrl: "/images/project-worlds/originals/plotter.webp",
        tags: ["CNC", "Robotics", "Python"]
      }
    ]
  },
  {
    id: "bits",
    lane: 0,
    title: "B.E. Civil Engineering + M.Sc. Biological Sciences",
    company: "BITS Pilani, Hyderabad Campus",
    headline: "Dual degree: civil engineering and biological sciences.",
    type: "education",
    subtype: 'role',
    start: "2016-08-01",
    end: "2021-05-30",
    summary: "Dual degree in civil engineering and biological sciences, alongside medical device design, TEDx stage design, and student clubs.",
    bullets: [
      "Five-year dual degree combining structural civil engineering and biological sciences.",
      "First exposure to biodesign and medical hardware through lab workshops and clinical projects.",
      "Worked on a low-cost antimicrobial testing device and a water-saving modular toilet concept.",
      "Stage Design Head for TEDx BITS Hyderabad: designed and built the stage set.",
      "Secretary of Synapsis, the Biological Sciences Association.",
      "Founded and taught Inferno, the campus self-defense club.",
      "Played on the institute Hockey A Team."
    ],
    logoUrl: "https://upload.wikimedia.org/wikipedia/en/d/d3/BITS_Pilani-Logo.svg",
    imageUrl: "/images/bits_hyderabad.jpg",
    skills: [
      { label: "Healthcare Hardware", description: "Designing compact diagnostic tools for lab technicians." },
      { label: "Product Design", description: "Taking physical ideas from sketch to enclosure and components." },
      { label: "PCB Layout", description: "Coordinating circuit layouts and component sizing with vendors." },
      { label: "Water Efficiency", description: "Designing sanitation fixtures that cut water use." },
      { label: "Ergonomics", description: "Shaping controls and handles around how people actually use them." },
      { label: "Systems Thinking", description: "Connecting hardware, software, and day-to-day workflows." }
    ],
    featureCards: [
      {
        title: "Rightbiotic: Antimicrobial Testing Machine",
        subtitle: "Healthcare Instrumentation",
        summary: "Worked on a compact antimicrobial resistance tester meant to cut lab turnaround from days to hours.",
        expandedSummary: "Worked under the late Dr. Suman Kapur to repurpose a UTI analysis machine for antimicrobial resistance testing. I owned the enclosure and hardware packaging, worked with PCB vendors to shrink the footprint with smaller components, and co-designed a simple companion app for lab technicians. The project could not be fabricated due to COVID-19 disruptions and health constraints.",
        pills: [
          { label: "AMR Testing", description: "Checking which antibiotics work against resistant bacteria." },
          { label: "PCB Packaging", description: "Working with PCB vendors to shrink board footprint." },
          { label: "Lab Devices", description: "Diagnostic hardware built for everyday technician use." },
          { label: "Rapid Diagnostics", description: "Aiming to cut test turnaround from days to hours." }
        ],
        details: [
          "Repurposed a UTI testing machine for antimicrobial resistance workflows.",
          "Proposed a smaller enclosure and PCB layout with vendors.",
          "Co-designed a plain companion app for lab technicians."
        ],
        skills: [
          { label: "Healthcare Hardware", description: "Diagnostic device packaging for lab use." },
          { label: "PCB Coordination", description: "Component sizing and vendor reviews." },
          { label: "Product Design", description: "Hardware enclosure and workflow design." },
          { label: "App Co-Design", description: "Working with a software partner on technician UX." }
        ]
      },
      {
        title: "Modular Water Closet System",
        subtitle: "Sanitation Design",
        summary: "Designed a water-saving modular toilet concept with an adjustable bidet handle for standard fixtures.",
        expandedSummary: "Designed a modular toilet and bidet concept focused on cutting water waste while fitting standard Western fixtures. I created concept renders for a water-saving flush mechanism, an attachable bidet, and an ergonomic handle with adjustable angle and flow control.",
        imageUrl: "/images/bits/bidet-design-concept.webp",
        media: [
          {
            url: "/images/bits/bidet-design-concept.webp",
            alt: "Concept render of the attachable bidet for the Modular Water Closet System",
            label: "Attachable bidet · concept render"
          },
          {
            url: "/images/bits/bidet-handle-concept.webp",
            alt: "Concept render of the adjustable ergonomic bidet handle",
            label: "Adjustable handle · concept render"
          }
        ],
        pills: [
          { label: "Water Efficiency", description: "Cutting flush volume without losing usability." },
          { label: "Ergonomics", description: "Adjusting handle angle and force for comfort." },
          { label: "Modular Fit", description: "Parts that attach to standard Western toilets." },
          { label: "Sanitation", description: "Everyday bathroom hardware and hygiene." }
        ],
        details: [
          "Designed a water-saving flush mechanism.",
          "Modeled an adjustable handle with angle and flow control.",
          "Created an attachable bidet designed to fit standard Western toilets."
        ],
        skills: [
          { label: "Water Efficiency", description: "Cutting flush volume in everyday fixtures." },
          { label: "Ergonomic Design", description: "Shaping controls for reach and hand force." },
          { label: "Modular Design", description: "Building add-on parts that fit existing toilets." },
          { label: "Concept Rendering", description: "3D renders to test and present mechanical ideas." }
        ]
      }
    ]
  }
];
