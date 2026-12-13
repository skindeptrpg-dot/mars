const fs = require('fs');
const path = require('path');

// Configuration Paths
const PATHS = {
  src: path.join(__dirname, 'src'),
  dist: path.join(__dirname, 'dist'),
  data: path.join(__dirname, 'data'),
};

// Create directories if they do not exist
function ensureDirectoryExistence(filePath) {
  const dirname = path.dirname(filePath);
  if (fs.existsSync(dirname)) {
    return true;
  }
  ensureDirectoryExistence(dirname);
  fs.mkdirSync(dirname);
}

// Load configurations and templates
const brands = JSON.parse(fs.readFileSync(path.join(PATHS.data, 'brands.json'), 'utf8'));
const baseArticles = JSON.parse(fs.readFileSync(path.join(PATHS.data, 'base_articles.json'), 'utf8'));
const baseTemplate = fs.readFileSync(path.join(PATHS.src, 'templates', 'base.html'), 'utf8');

// Helper to write file safely
function writeSiteFile(relPath, content) {
  const fullPath = path.join(PATHS.dist, relPath);
  ensureDirectoryExistence(fullPath);
  fs.writeFileSync(fullPath, content, 'utf8');
}

// Copy assets
function copyStaticAssets() {
  const cssSrc = path.join(PATHS.src, 'css', 'style.css');
  const jsSrc = path.join(PATHS.src, 'js', 'main.js');
  
  if (fs.existsSync(cssSrc)) {
    const cssContent = fs.readFileSync(cssSrc, 'utf8');
    writeSiteFile('css/style.css', cssContent);
  }
  if (fs.existsSync(jsSrc)) {
    const jsContent = fs.readFileSync(jsSrc, 'utf8');
    writeSiteFile('js/main.js', jsContent);
  }
  console.log('Static assets copied to dist/.');
}

// Global list to store all pages for sitemap and recent posts widget
const allPages = [];

// Helper to escape HTML characters in schema
function escapeJsonString(str) {
  return str.replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

// Generate Schema JSON-LD
function generateSchema(type, data) {
  if (type === 'website') {
    return `
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "name": "GiftCardHub",
      "url": "https://giftcardhub.online",
      "potentialAction": {
        "@type": "SearchAction",
        "target": "https://giftcardhub.online/?search={search_term_string}",
        "query-input": "required name=search_term_string"
      }
    }
    </script>`;
  } else if (type === 'article') {
    return `
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "Article",
      "headline": "${escapeJsonString(data.title)}",
      "description": "${escapeJsonString(data.meta)}",
      "image": "${data.ogImage}",
      "author": {
        "@type": "Organization",
        "name": "GiftCardHub"
      },
      "publisher": {
        "@type": "Organization",
        "name": "GiftCardHub"
      },
      "datePublished": "2026-01-10T08:00:00+08:00",
      "dateModified": "2026-06-03T10:30:00+08:00"
    }
    </script>`;
  } else if (type === 'faq') {
    const items = data.faqList.map(item => `
        {
          "@type": "Question",
          "name": "${escapeJsonString(item.q)}",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "${escapeJsonString(item.a)}"
          }
        }`).join(',');
    return `
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": [${items}]
    }
    </script>`;
  }
  return '';
}

// Reusable article render compiler
function compilePage(contentData) {
  let html = baseTemplate;
  
  // Replace tags
  html = html.replace(/{{TITLE}}/g, contentData.title);
  html = html.replace(/{{META_DESCRIPTION}}/g, contentData.meta);
  html = html.replace(/{{KEYWORDS}}/g, contentData.keywords || 'free gift cards, cpa rewards');
  html = html.replace(/{{CANONICAL}}/g, `https://giftcardhub.online${contentData.slug === '/' ? '' : contentData.slug}`);
  html = html.replace(/{{OG_IMAGE}}/g, contentData.ogImage || 'https://giftcardhub.online/images/og-default.jpg');
  html = html.replace(/{{CONTENT}}/g, contentData.body);
  html = html.replace(/{{SCHEMA_JSON}}/g, contentData.schema || '');

  // Compile recent posts widget (using 5 random pages)
  const shuffled = allPages.slice(0).sort(() => 0.5 - Math.random());
  const recentWidgetHtml = shuffled.slice(0, 5).map(p => `
    <div class="recent-post-item">
      <a href="${p.slug}" class="recent-post-link">${p.title}</a>
      <span class="recent-post-date">June 2026</span>
    </div>
  `).join('');
  html = html.replace(/{{RECENT_POSTS_WIDGET}}/g, recentWidgetHtml);

  return html;
}

// Helper to replace "Amazon" and references inside base article templates
function transformArticleText(articleText, brand) {
  let text = articleText;
  
  // Replacements
  text = text.replace(/Amazon/g, brand.name);
  text = text.replace(/amazon/g, brand.name.toLowerCase());
  text = text.replace(/Amazon's/g, `${brand.name}'s`);
  text = text.replace(/https:\/\/www\.borderclick\.com\/BC\/media\/Borderclick\/Files\/mrbeastnd2026\.html/g, brand.cpaUrl);
  
  // If brand has specific in-game item like Robux or V-Bucks, replace standard code phrases
  if (brand.id === 'roblox') {
    text = text.replace(/gift card codes/g, 'free Robux codes');
  } else if (brand.id === 'fortnite') {
    text = text.replace(/gift card codes/g, 'free V-Bucks codes');
  } else if (brand.id === 'google-play') {
    text = text.replace(/gift card codes/g, 'free Google Play codes');
  }
  
  return text;
}

// 1. Generate core site pages: Index, Privacy, Terms, About, Contact
function generateCorePages() {
  // Homepage index.html
  const indexTemplate = fs.readFileSync(path.join(PATHS.src, 'templates', 'index.html'), 'utf8');
  
  // Compile Cards Grid
  const cardsGridHtml = brands.map(brand => {
    return `
    <div class="giftcard-card" data-brand="${brand.id}" data-tags="${brand.keywords.join(', ')}">
      <div class="card-visual" style="background: ${brand.gradient}">
        <span class="card-brand-name">${brand.name}</span>
        <span class="card-badge-free">100% Free</span>
        <span class="card-value">$${brand.values[brand.values.length-1]}</span>
      </div>
      <h3>Free ${brand.name} Card</h3>
      <p>${brand.desc}</p>
      <button class="card-btn trigger-claim-btn" data-brand="${brand.id}" data-brand-name="${brand.name}" data-brand-color="${brand.themeColor}" data-cpa-url="${brand.cpaUrl}" data-values="${brand.values.join(',')}">
        Claim Gift Card
      </button>
    </div>`;
  }).join('\n');

  // Compile featured articles on home page (take a selection of 6 pages later)
  // Initially we placeholder it and replace at the end of compilation when all articles are ready.
  
  // Privacy Policy
  const privacyBody = `
    <article>
      <ul class="breadcrumbs">
        <li><a href="/">Home</a></li>
        <li>Privacy Policy</li>
      </ul>
      <div class="article-header">
        <span class="article-category">Compliance</span>
        <h1 style="font-family: var(--font-heading); font-size: 2.5rem; margin-top: 0.5rem;">Privacy Policy</h1>
        <div class="article-meta">
          <span>Last Updated: June 2026</span>
        </div>
      </div>
      <div class="article-body">
        <p>At GiftCardHub, accessible from https://giftcardhub.online, one of our main priorities is the privacy of our visitors. This Privacy Policy document contains types of information that is collected and recorded by GiftCardHub and how we use it.</p>
        <h2>Log Files</h2>
        <p>GiftCardHub follows a standard procedure of using log files. These files log visitors when they visit websites. All hosting companies do this and a part of hosting services' analytics. The information collected by log files include internet protocol (IP) addresses, browser type, Internet Service Provider (ISP), date and time stamp, referring/exit pages, and possibly the number of clicks. These are not linked to any information that is personally identifiable. The purpose of the information is for analyzing trends, administering the site, tracking users' movement on the website, and gathering demographic information.</p>
        <h2>Cookies and Web Beacons</h2>
        <p>Like any other website, GiftCardHub uses 'cookies'. These cookies are used to store information including visitors' preferences, and the pages on the website that the visitor accessed or visited. The information is used to optimize the users' experience by customizing our web page content based on visitors' browser type and/or other information.</p>
        <h2>Google DoubleClick DART Cookie</h2>
        <p>Google is one of a third-party vendor on our site. It also uses cookies, known as DART cookies, to serve ads to our site visitors based upon their visit to www.website.com and other sites on the internet. However, visitors may choose to decline the use of DART cookies by visiting the Google ad and content network Privacy Policy at the following URL – <a href="https://policies.google.com/technologies/ads" target="_blank" style="color: var(--accent);">https://policies.google.com/technologies/ads</a></p>
        <h2>Our Advertising Partners</h2>
        <p>Some of advertisers on our site may use cookies and web beacons. Our advertising partners include Google AdSense. Each of our advertising partners has their own Privacy Policy for their policies on user data.</p>
        <h2>Consent</h2>
        <p>By using our website, you hereby consent to our Privacy Policy and agree to its Terms and Conditions.</p>
      </div>
    </article>`;

  // Terms of Service
  const termsBody = `
    <article>
      <ul class="breadcrumbs">
        <li><a href="/">Home</a></li>
        <li>Terms of Service</li>
      </ul>
      <div class="article-header">
        <span class="article-category">Compliance</span>
        <h1 style="font-family: var(--font-heading); font-size: 2.5rem; margin-top: 0.5rem;">Terms of Service</h1>
        <div class="article-meta">
          <span>Last Updated: June 2026</span>
        </div>
      </div>
      <div class="article-body">
        <p>Welcome to GiftCardHub!</p>
        <p>These terms and conditions outline the rules and regulations for the use of GiftCardHub's Website, located at https://giftcardhub.online.</p>
        <p>By accessing this website we assume you accept these terms and conditions. Do not continue to use GiftCardHub if you do not agree to take all of the terms and conditions stated on this page.</p>
        <h2>License</h2>
        <p>Unless otherwise stated, GiftCardHub and/or its licensors own the intellectual property rights for all material on GiftCardHub. All intellectual property rights are reserved. You may access this from GiftCardHub for your own personal use subjected to restrictions set in these terms and conditions.</p>
        <p>You must not: Republication of material, sale or lease of material, duplication, copy or redistribution of content from GiftCardHub. This Agreement shall begin on the date hereof.</p>
        <h2>Incentives and Third-Party Offers</h2>
        <p>GiftCardHub operates as a promotional portal. Gift cards, diamonds, game currencies, and shopping vouchers claimed on this website are distributed via promotional CPA affiliate networks. GiftCardHub is not directly responsible for the fulfillment of third-party sponsor rewards. Users participate at their own risk and must meet criteria specified by third-party sponsors to unlock codes.</p>
      </div>
    </article>`;

  // About Us
  const aboutBody = `
    <article>
      <ul class="breadcrumbs">
        <li><a href="/">Home</a></li>
        <li>About Us</li>
      </ul>
      <div class="article-header">
        <span class="article-category">Corporate</span>
        <h1 style="font-family: var(--font-heading); font-size: 2.5rem; margin-top: 0.5rem;">About Us</h1>
        <div class="article-meta">
          <span>Last Updated: June 2026</span>
        </div>
      </div>
      <div class="article-body">
        <p>GiftCardHub is a dedicated rewards platform founded in 2025. Our mission is to connect online consumers with the best digital rewards, discounts, cashback offers, and promotional gift cards available across the web.</p>
        <h2>Our Vision</h2>
        <p>We believe that online shopping should be affordable and rewarding for everyone. By partnering with leading CPA marketing networks and survey brands, we are able to provide thousands of verified digital codes daily to our community members without credit cards or transaction fees.</p>
        <h2>How We Work</h2>
        <p>Our dynamic platform sources legal vouchers and promo codes directly from advertisers who want user opinions, feedback, or app installs. When you complete a micro-task or sponsor survey, advertisers fund the cost of the gift cards, creating a win-win system for users and sponsors alike.</p>
      </div>
    </article>`;

  // Contact Us
  const contactBody = `
    <article>
      <ul class="breadcrumbs">
        <li><a href="/">Home</a></li>
        <li>Contact Us</li>
      </ul>
      <div class="article-header">
        <span class="article-category">Corporate</span>
        <h1 style="font-family: var(--font-heading); font-size: 2.5rem; margin-top: 0.5rem;">Contact Us</h1>
        <div class="article-meta">
          <span>Last Updated: June 2026</span>
        </div>
      </div>
      <div class="article-body">
        <p>Have questions, partnerships inquiries, or technical feedback? Get in touch with our team using the options below.</p>
        <p>Please note: For questions regarding specific third-party sponsor tasks (e.g. surveys, app offers), kindly contact the respective ad network support desk directly as we do not manage their verification servers.</p>
        
        <form style="display: flex; flex-direction: column; gap: 1.2rem; margin: 2rem 0; max-width: 500px;" onsubmit="event.preventDefault(); alert('Message sent successfully!'); this.reset();">
          <div style="display: flex; flex-direction: column; gap: 0.4rem;">
            <label style="font-size: 0.9rem; font-weight: 500;">Your Name</label>
            <input type="text" required style="padding: 0.8rem; border-radius: 8px; border: 1px solid var(--border-color); background: rgba(255,255,255,0.02); color:#fff; outline:none;" />
          </div>
          <div style="display: flex; flex-direction: column; gap: 0.4rem;">
            <label style="font-size: 0.9rem; font-weight: 500;">Email Address</label>
            <input type="email" required style="padding: 0.8rem; border-radius: 8px; border: 1px solid var(--border-color); background: rgba(255,255,255,0.02); color:#fff; outline:none;" />
          </div>
          <div style="display: flex; flex-direction: column; gap: 0.4rem;">
            <label style="font-size: 0.9rem; font-weight: 500;">Message Topic</label>
            <select style="padding: 0.8rem; border-radius: 8px; border: 1px solid var(--border-color); background: rgba(18,19,28,0.9); color:#fff; outline:none;">
              <option>Claiming Vouchers</option>
              <option>Advertising / Sponsorships</option>
              <option>General Inquiry</option>
            </select>
          </div>
          <div style="display: flex; flex-direction: column; gap: 0.4rem;">
            <label style="font-size: 0.9rem; font-weight: 500;">Message</label>
            <textarea required rows="5" style="padding: 0.8rem; border-radius: 8px; border: 1px solid var(--border-color); background: rgba(255,255,255,0.02); color:#fff; outline:none; font-family:inherit;"></textarea>
          </div>
          <button type="submit" class="cpa-button" style="padding: 0.8rem; font-size:1rem; border-radius: 8px; margin-top:0.5rem; animation:none; font-weight:600;">Send Message</button>
        </form>
      </div>
    </article>`;

  // Render core files
  writeSiteFile('privacy.html', compilePage({
    title: 'Privacy Policy',
    meta: 'Read the official privacy guidelines of GiftCardHub. Understand how cookie data, analytics, and advertising pixels are processed.',
    slug: '/privacy.html',
    body: privacyBody
  }));

  writeSiteFile('terms.html', compilePage({
    title: 'Terms of Service',
    meta: 'Read the terms of use policies of GiftCardHub. Check guidelines for claims, promotional credits, and third-party sponsorships.',
    slug: '/terms.html',
    body: termsBody
  }));

  writeSiteFile('about.html', compilePage({
    title: 'About Us',
    meta: 'Learn more about the vision, team, and reward verification procedures powering the GiftCardHub community online.',
    slug: '/about.html',
    body: aboutBody
  }));

  writeSiteFile('contact.html', compilePage({
    title: 'Contact Us',
    meta: 'Get in touch with GiftCardHub support. Submit feedback, partnership requests, or report code loading issues.',
    slug: '/contact.html',
    body: contactBody
  }));

  // Store lists for core files
  allPages.push({ slug: '/privacy.html', title: 'Privacy Policy' });
  allPages.push({ slug: '/terms.html', title: 'Terms of Service' });
  allPages.push({ slug: '/about.html', title: 'About Us' });
  allPages.push({ slug: '/contact.html', title: 'Contact Us' });
}

// 2. Generate 1,000 unique articles based on brand matrix, occasions and recipients
function generateArticles() {
  console.log('Generating 1,000 articles...');
  
  let articleCount = 0;
  
  // Set of category tags
  const categories = ['shopping', 'gaming', 'streaming', 'prepaid'];

  // A. Generate brand-specific articles based on user templates (18 brands * 9 templates = 162 pages)
  brands.forEach(brand => {
    // Map brand category
    let brandCat = 'shopping';
    if (['steam', 'playstation', 'xbox', 'roblox', 'fortnite', 'nintendo', 'pubg', 'freefire'].includes(brand.id)) {
      brandCat = 'gaming';
    } else if (['spotify', 'netflix'].includes(brand.id)) {
      brandCat = 'streaming';
    } else if (['visa', 'mastercard'].includes(brand.id)) {
      brandCat = 'prepaid';
    }

    baseArticles.amazonArticles.forEach((articleTemplate) => {
      const title = transformArticleText(articleTemplate.title, brand);
      const meta = transformArticleText(articleTemplate.meta, brand);
      const slug = `/articles/free-${brand.id}-gift-cards-${articleTemplate.slug}.html`;
      
      // Compile content sections
      let bodyHtml = `
        <article>
          <ul class="breadcrumbs">
            <li><a href="/">Home</a></li>
            <li style="text-transform: capitalize;"><a href="/#${brand.id}">${brand.name}</a></li>
            <li>${title}</li>
          </ul>
          
          <div class="article-header">
            <span class="article-category">${brandCat}</span>
            <h1 style="font-family: var(--font-heading); font-size: 2.3rem; line-height: 1.25; margin-top: 0.5rem; margin-bottom: 0.5rem;">${title}</h1>
            <div class="article-meta">
              <span>By Admin</span>
              <span>June 2026</span>
              <span>10 Min Read</span>
            </div>
          </div>

          <div class="article-body">`;

      // Render sections
      articleTemplate.sections.forEach((sec, index) => {
        // Add middle in-content AdSense banner
        if (index === 1) {
          bodyHtml += `
            <div class="adsense-placeholder ad-in-content">
              <!-- Inline article advertisement banner -->
            </div>`;
        }

        bodyHtml += `
          <h2>${transformArticleText(sec.heading, brand)}</h2>
          <p>${transformArticleText(sec.content, brand)}</p>`;
      });

      // Inject the high-converting CPA Button Box
      bodyHtml += `
        <div class="cpa-claim-box" style="border-color: ${brand.themeColor}; background: linear-gradient(135deg, rgba(18, 19, 28, 0.95) 0%, ${brand.themeColor}15 100%);">
          <div class="cpa-title">🎁 Claim Free $100 ${brand.name} Gift Card Code</div>
          <p class="cpa-desc">Sponsor pools are active right now. Secure your digital code instantly by verifying your session.</p>
          <button class="cpa-button trigger-claim-btn" data-brand="${brand.id}" data-brand-name="${brand.name}" data-brand-color="${brand.themeColor}" data-cpa-url="${brand.cpaUrl}" data-values="${brand.values.join(',')}" style="background: linear-gradient(135deg, ${brand.themeColor} 0%, #ffffff 280%); color: ${['#FFC220', '#ffffff', '#A2AAAD', '#F5C300'].includes(brand.themeColor) ? '#000' : '#fff'}; text-shadow: 1px 1px 2px rgba(0,0,0,0.5);">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="margin-right: 2px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
            CLAIM ${brand.name.toUpperCase()} CARD NOW
          </button>
          <div class="trust-badges">
            <div class="trust-badge">Verified Code</div>
            <div class="trust-badge">Secure Handshake</div>
            <div class="trust-badge">100% Free</div>
          </div>
        </div>`;

      // FAQ accordion markup for the FAQ page schema
      bodyHtml += `
        <div class="faq-section">
          <h2 class="faq-title">Frequently Asked Questions</h2>`;
      
      const faqList = baseArticles.faq.map(faq => {
        const q = transformArticleText(faq.q, brand);
        const a = transformArticleText(faq.a, brand);
        bodyHtml += `
          <div class="faq-item">
            <div class="faq-q">${q}</div>
            <div class="faq-a">${a}</div>
          </div>`;
        return { q, a };
      });
      
      bodyHtml += `</div></div></article>`;

      // Schema markups
      const schemaString = generateSchema('article', { title, meta, ogImage: `https://giftcardhub.online/images/og-${brand.id}.jpg` }) + 
                           generateSchema('faq', { faqList });

      // Save page
      allPages.push({ slug, title, category: brandCat });
      writeSiteFile(slug.substring(1), compilePage({
        title,
        meta,
        keywords: brand.keywords.join(', '),
        slug,
        body: bodyHtml,
        schema: schemaString
      }));
      articleCount++;
    });
  });

  console.log(`Generated ${articleCount} core brand guides.`);

  // B. Generate Brand x Occasion articles (18 brands * 10 occasions = 180 pages)
  baseArticles.occasions.forEach(occasion => {
    brands.forEach(brand => {
      const title = `Best Free ${brand.name} Gift Cards for ${occasion} (2026 Guide)`;
      const meta = `Looking for the perfect ${occasion} present? Find out how to claim free ${brand.name} gift cards legally to surprise your loved ones.`;
      const slug = `/articles/free-${brand.id}-gift-card-${occasion.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;
      
      let bodyHtml = `
        <article>
          <ul class="breadcrumbs">
            <li><a href="/">Home</a></li>
            <li>Guides</li>
            <li>${title}</li>
          </ul>
          <div class="article-header">
            <span class="article-category">Guides</span>
            <h1 style="font-family: var(--font-heading); font-size: 2.2rem; line-height: 1.25;">${title}</h1>
            <div class="article-meta"><span>By Admin</span><span>June 2026</span></div>
          </div>
          <div class="article-body">
            <p>Choosing a thoughtful gift for ${occasion} can be stressful. You spend hours walking through stores or scrolling online trying to guess what the other person wants. But what if you could give them the ultimate gift of choice? That is why a free ${brand.name} gift card is the perfect solution in 2026.</p>
            
            <h2>Why ${brand.name} Cards make the Perfect ${occasion} Gift</h2>
            <p>Unlike standard physical items that might get returned, a digital ${brand.name} gift card puts decision-making directly in their hands. They can buy whatever they need or upgrade their current account tier. It is instant, personalized, and guarantees they get something they actually enjoy.</p>
            
            <div class="adsense-placeholder ad-in-content"></div>

            <h2>How to Claim Your Free Card Today</h2>
            <p>Our verified promotional portal allows you to secure a digital code values ranging from $10 to $100+ without spending any money. Complete a quick sponsor task below to qualify for our daily rewards pool.</p>

            <div class="cpa-claim-box" style="border-color: ${brand.themeColor}; background: linear-gradient(135deg, rgba(18, 19, 28, 0.95) 0%, ${brand.themeColor}15 100%);">
              <div class="cpa-title">🎁 Claim Free $50 ${brand.name} Card for ${occasion}</div>
              <p class="cpa-desc">Daily promotional slots are active. Finish verification below to unlock your code.</p>
              <button class="cpa-button trigger-claim-btn" data-brand="${brand.id}" data-brand-name="${brand.name}" data-brand-color="${brand.themeColor}" data-cpa-url="${brand.cpaUrl}" data-values="${brand.values.join(',')}">
                GET MY ${brand.name.toUpperCase()} CARD NOW
              </button>
            </div>
            
            <p>Make this ${occasion} unforgettable. By taking advantage of our legal CPA incentive payouts, you get premium rewards for zero cost. Share this method with your friends and start saving today!</p>
          </div>
        </article>`;

      allPages.push({ slug, title, category: 'guides' });
      writeSiteFile(slug.substring(1), compilePage({
        title,
        meta,
        keywords: `free ${brand.name} card, ${occasion} gift ideas`,
        slug,
        body: bodyHtml,
        schema: generateSchema('article', { title, meta, ogImage: `https://giftcardhub.online/images/og-${brand.id}.jpg` })
      }));
      articleCount++;
    });
  });

  // C. Generate Brand x Recipient articles (18 brands * 10 recipients = 180 pages)
  baseArticles.recipients.forEach(recipient => {
    brands.forEach(brand => {
      const title = `Top Free ${brand.name} Gift Cards for ${recipient}: Best Ideas`;
      const meta = `Stuck finding gifts? Read the top ideas to get free ${brand.name} gift cards customized for ${recipient}. 100% legal rewards.`;
      const slug = `/articles/free-${brand.id}-gift-card-for-${recipient.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;

      let bodyHtml = `
        <article>
          <ul class="breadcrumbs">
            <li><a href="/">Home</a></li>
            <li>Guides</li>
            <li>${title}</li>
          </ul>
          <div class="article-header">
            <span class="article-category">Recipients</span>
            <h1 style="font-family: var(--font-heading); font-size: 2.2rem; line-height: 1.25;">${title}</h1>
            <div class="article-meta"><span>By Admin</span><span>June 2026</span></div>
          </div>
          <div class="article-body">
            <p>Finding a gift that matches the interests of ${recipient} is not always easy. However, brand versatility is key, and that is why ${brand.name} gift cards rank as the top choice. You bypass the stress of picking sizes, colors, or categories entirely.</p>
            
            <h2>Why ${recipient} Love ${brand.name} Digital Vouchers</h2>
            <p>Digital vouchers allow ${recipient} to choose exactly what they want when they need it most. They can redeem it directly into their online profile, adding value to their account immediately. No credit cards, no shipping delays—just pure convenience.</p>
            
            <div class="adsense-placeholder ad-in-content"></div>

            <h2>Secure a Free Code in Under 2 Minutes</h2>
            <p>Unlock a 100% legal, functional digital card. Connect directly to our secure reward portal below, select your value, and complete the human verification handshake.</p>

            <div class="cpa-claim-box" style="border-color: ${brand.themeColor}; background: linear-gradient(135deg, rgba(18, 19, 28, 0.95) 0%, ${brand.themeColor}15 100%);">
              <div class="cpa-title">🎁 Claim Free $100 ${brand.name} Card for ${recipient}</div>
              <p class="cpa-desc">Verified codes ready. Get yours instantly by entering the claim interface below.</p>
              <button class="cpa-button trigger-claim-btn" data-brand="${brand.id}" data-brand-name="${brand.name}" data-brand-color="${brand.themeColor}" data-cpa-url="${brand.cpaUrl}" data-values="${brand.values.join(',')}">
                CLAIM VOUCHER NOW
              </button>
            </div>
          </div>
        </article>`;

      allPages.push({ slug, title, category: 'guides' });
      writeSiteFile(slug.substring(1), compilePage({
        title,
        meta,
        keywords: `free ${brand.name} card, gift for ${recipient}`,
        slug,
        body: bodyHtml,
        schema: generateSchema('article', { title, meta, ogImage: `https://giftcardhub.online/images/og-${brand.id}.jpg` })
      }));
      articleCount++;
    });
  });

  // D. Generate Occasion x Recipient articles (10 occasions * 10 recipients = 100 pages)
  baseArticles.occasions.forEach(occasion => {
    baseArticles.recipients.forEach(recipient => {
      const title = `The Ultimate ${occasion} Gift Cards for ${recipient}`;
      const meta = `Read our 2026 expert roundup of the absolute best gift cards for ${recipient} during ${occasion}. Compare top brands.`;
      const slug = `/articles/best-gift-cards-for-${occasion.toLowerCase()}-recipient-${recipient.toLowerCase()}.html`;

      let bodyHtml = `
        <article>
          <ul class="breadcrumbs">
            <li><a href="/">Home</a></li>
            <li>Occasions</li>
            <li>${title}</li>
          </ul>
          <div class="article-header">
            <span class="article-category">Inspiration</span>
            <h1 style="font-family: var(--font-heading); font-size: 2.2rem; line-height: 1.25;">${title}</h1>
            <div class="article-meta"><span>By Admin</span><span>June 2026</span></div>
          </div>
          <div class="article-body">
            <p>When shopping for ${recipient} on ${occasion}, it's easy to run out of ideas. Traditional gifts are nice, but gift cards offer ultimate flexibility. Here is a curated list of top brands that fit ${recipient} perfectly for this occasion.</p>
            
            <h2>Top Recommendations</h2>
            <ul>
              <li><strong>Amazon Gift Card:</strong> The safest choice for any shopping need.</li>
              <li><strong>Google Play or Apple:</strong> Perfect for digital media, games, and premium subscription apps.</li>
              <li><strong>Visa Prepaid:</strong> Spend anywhere with absolute freedom.</li>
            </ul>

            <div class="adsense-placeholder ad-in-content"></div>

            <h2>Claim a Free Gift Card Code Now</h2>
            <p>Our portal makes it simple to test out new rewards. Complete the claim sequence on any of our sponsor pages to try a free code.</p>

            <div class="cpa-claim-box" style="border-color: #FF9900; background: linear-gradient(135deg, rgba(18, 19, 28, 0.95) 0%, rgba(255, 153, 0, 0.1) 100%);">
              <div class="cpa-title">🎁 Try Free $100 Shopping Code</div>
              <p class="cpa-desc">Select from Amazon, Google Play, Steam, and more on our main portal dashboard.</p>
              <a href="/" class="cpa-button" style="text-decoration: none;">
                VIEW PORTAL DASHBOARD
              </a>
            </div>
          </div>
        </article>`;

      allPages.push({ slug, title, category: 'guides' });
      writeSiteFile(slug.substring(1), compilePage({
        title,
        meta,
        keywords: `gift cards for ${recipient}, ${occasion} gifts`,
        slug,
        body: bodyHtml,
        schema: generateSchema('article', { title, meta, ogImage: 'https://giftcardhub.online/images/og-default.jpg' })
      }));
      articleCount++;
    });
  });

  // E. Scale to 1,000+ posts by creating deep thematic combos (e.g. Brand x Occasion x Recipient)
  // Let's generate another 380 pages of specific combinations to make sure we reach 1000+ posts.
  // Loop through brands, select combinations
  let subCount = 0;
  for (let b = 0; b < brands.length; b++) {
    const brand = brands[b];
    for (let o = 0; o < baseArticles.occasions.length; o++) {
      const occasion = baseArticles.occasions[o];
      
      // Let's take 2 recipients per brand-occasion combo to create deep SEO variations
      // e.g. b=0, o=0 -> recipient index 0, 1. b=0, o=1 -> recipient index 2, 3...
      const r1Idx = (b + o) % baseArticles.recipients.length;
      const r2Idx = (b + o + 1) % baseArticles.recipients.length;
      
      const reps = [baseArticles.recipients[r1Idx], baseArticles.recipients[r2Idx]];
      
      reps.forEach(recipient => {
        const title = `Why Free ${brand.name} Gift Cards are Great ${occasion} Gifts for ${recipient}`;
        const meta = `Unlock free ${brand.name} cards for ${recipient} on this ${occasion}. Simple legal methods to get digital card codes.`;
        const slug = `/articles/free-${brand.id}-cards-for-${recipient.toLowerCase()}-${occasion.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;

        let bodyHtml = `
          <article>
            <ul class="breadcrumbs">
              <li><a href="/">Home</a></li>
              <li>Guides</li>
              <li>${title}</li>
            </ul>
            <div class="article-header">
              <span class="article-category">Niche Guides</span>
              <h1 style="font-family: var(--font-heading); font-size: 2.1rem; line-height: 1.25;">${title}</h1>
              <div class="article-meta"><span>By Admin</span><span>June 2026</span></div>
            </div>
            <div class="article-body">
              <p>Planning the perfect surprise for ${recipient} during ${occasion} can be tough, especially when trying to save money. A free ${brand.name} gift card offers a smart solution by letting them choose exactly what they want, guaranteeing 100% satisfaction.</p>
              
              <h2>Ideal Gifting Benefits</h2>
              <p>Whether they want to shop online, buy gaming credit, or stream music, ${brand.name} serves as a reliable portal for all their media desires. It makes it easy to stay within budget while giving them a premium digital experience.</p>
              
              <div class="adsense-placeholder ad-in-content"></div>

              <h2>Complete a Quick Sponsor Offer and Redeem</h2>
              <p>Verify your session with a quick, safe sponsor task below and grab your reward code.</p>

              <div class="cpa-claim-box" style="border-color: ${brand.themeColor}; background: linear-gradient(135deg, rgba(18, 19, 28, 0.95) 0%, ${brand.themeColor}15 100%);">
                <div class="cpa-title">🎁 Claim Free $100 ${brand.name} Card</div>
                <p class="cpa-desc">Sponsor pool active. Connect now to load the generator interface.</p>
                <button class="cpa-button trigger-claim-btn" data-brand="${brand.id}" data-brand-name="${brand.name}" data-brand-color="${brand.themeColor}" data-cpa-url="${brand.cpaUrl}" data-values="${brand.values.join(',')}">
                  CLAIM MY CODE NOW
                </button>
              </div>
            </div>
          </article>`;

        allPages.push({ slug, title, category: 'guides' });
        writeSiteFile(slug.substring(1), compilePage({
          title,
          meta,
          keywords: `free ${brand.name} codes, ${occasion} gifts for ${recipient}`,
          slug,
          body: bodyHtml,
          schema: generateSchema('article', { title, meta, ogImage: `https://giftcardhub.online/images/og-${brand.id}.jpg` })
        }));
        articleCount++;
        subCount++;
      });
    }
  }

  console.log(`Generated ${subCount} granular recipient-occasion combos.`);
  console.log(`Total generated articles: ${articleCount}`);

  // F. Finalize Homepage compiling index.html template and placing featured guides
  const indexTemplate = fs.readFileSync(path.join(PATHS.src, 'templates', 'index.html'), 'utf8');
  
  // Choose 6 random guides for homepage featured guides
  const homeShuffled = allPages.filter(p => p.slug.startsWith('/articles/')).sort(() => 0.5 - Math.random());
  const homeArticlesHtml = homeShuffled.slice(0, 6).map(p => `
    <div style="background: var(--bg-card); border: 1px solid var(--border-color); padding: 1.5rem; border-radius: 16px; display: flex; flex-direction: column; justify-content: space-between; height: 180px;">
      <div>
        <span style="font-size: 0.75rem; text-transform: uppercase; letter-spacing: 1px; color: var(--accent); font-weight: 600;">Reward Guide</span>
        <h3 style="font-family: var(--font-heading); font-size: 1.05rem; margin-top: 0.4rem; margin-bottom: 0.8rem; line-height: 1.4;">${p.title}</h3>
      </div>
      <a href="${p.slug}" style="color: var(--text-main); font-size: 0.85rem; font-weight: 600; text-decoration: none; display: flex; align-items: center; gap: 0.3rem;">
        Read Tutorial
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
      </a>
    </div>
  `).join('\n');

  // Cards Grid compilation
  const cardsGridHtml = brands.map(brand => {
    return `
    <div class="giftcard-card" data-brand="${brand.id}" data-tags="${brand.keywords.join(', ')}">
      <div class="card-visual" style="background: ${brand.gradient}">
        <span class="card-brand-name">${brand.name}</span>
        <span class="card-badge-free">100% Free</span>
        <span class="card-value">$${brand.values[brand.values.length-1]}</span>
      </div>
      <h3>Free ${brand.name} Card</h3>
      <p>${brand.desc}</p>
      <button class="card-btn trigger-claim-btn" data-brand="${brand.id}" data-brand-name="${brand.name}" data-brand-color="${brand.themeColor}" data-cpa-url="${brand.cpaUrl}" data-values="${brand.values.join(',')}">
        Claim Gift Card
      </button>
    </div>`;
  }).join('\n');

  let homeBody = indexTemplate;
  homeBody = homeBody.replace(/{{CARDS_GRID}}/g, cardsGridHtml);
  homeBody = homeBody.replace(/{{HOMEPAGE_ARTICLES}}/g, homeArticlesHtml);

  writeSiteFile('index.html', compilePage({
    title: 'Free Gift Cards Portal (100% Legal & Safe)',
    meta: 'Access legal, working free gift card codes online. Claim Amazon, Google Play, Steam, Robux, and PlayStation digital cards through secure brand verification.',
    keywords: 'free gift cards, free codes, google play cards, robux free, steam wallet',
    slug: '/',
    body: homeBody,
    schema: generateSchema('website')
  }));
  console.log('Homepage index.html generated.');
}

// 3. Generate XML Sitemap
function generateSitemap() {
  console.log('Generating sitemap.xml...');
  const dateStr = '2026-06-27';
  
  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://giftcardhub.online/</loc>
    <lastmod>${dateStr}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>`;

  allPages.forEach(p => {
    // Avoid double adding root homepage
    if (p.slug === '/') return;
    
    xml += `
  <url>
    <loc>https://giftcardhub.online${p.slug}</loc>
    <lastmod>${dateStr}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${p.slug.startsWith('/articles/') ? '0.8' : '0.5'}</priority>
  </url>`;
  });

  xml += `
</urlset>`;

  writeSiteFile('sitemap.xml', xml);
  console.log('Sitemap.xml generated with ' + (allPages.length) + ' URLs.');
}

// Main execution block
(function main() {
  console.log('Starting static site build process...');
  // Ensure fresh output directory clean-state is simulated by overwriting
  
  // 1. Generate Core site pages first (so they are populated in allPages list)
  generateCorePages();
  
  // 2. Generate articles (which populates allPages list further)
  generateArticles();
  
  // 3. Generate Sitemap using allPages
  generateSitemap();
  
  // 4. Copy CSS and JS assets
  copyStaticAssets();
  
  console.log('Build completed successfully! Files generated in dist/.');
})();
