const fs = require('fs');
const path = require('path');
const { google } = require('googleapis');

const SCOPES = ['https://www.googleapis.com/auth/youtube.upload'];
const TOKEN_PATH = 'token.json';
const CREDENTIALS_PATH = 'credentials.json';

const UPLOAD_FOLDER = './shorts_to_upload';
const UPLOADED_FOLDER = './uploaded_shorts';

// Posting times (IST-friendly)
const POST_TIMES = ['12:00', '17:00', '21:00'];

async function authorize() {
  const content = fs.readFileSync(CREDENTIALS_PATH);
  const credentials = JSON.parse(content);
  const { client_secret, client_id, redirect_uris } = credentials.installed;

  const oAuth2Client = new google.auth.OAuth2(
    client_id,
    client_secret,
    redirect_uris[0]
  );

  if (!fs.existsSync(TOKEN_PATH)) {
    const authUrl = oAuth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: SCOPES,
    });

    console.log('\nOpen this URL in your browser:\n');
    console.log(authUrl);

    const readline = require('readline').createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    return new Promise((resolve) => {
      readline.question('\nEnter the code here: ', (code) => {
        readline.close();
        oAuth2Client.getToken(code, (err, token) => {
          if (err) return console.error('Error retrieving token', err);
          oAuth2Client.setCredentials(token);
          fs.writeFileSync(TOKEN_PATH, JSON.stringify(token));
          resolve(oAuth2Client);
        });
      });
    });
  } else {
    const token = fs.readFileSync(TOKEN_PATH);
    oAuth2Client.setCredentials(JSON.parse(token));
    return oAuth2Client;
  }
}

function generateTitle(fileName) {
  let base = fileName
    .replace('.mp4', '')
    .replace(/[_,-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (base.length > 80) {
    base = base.substring(0, 80);
  }

  if (!base || base.length < 3) {
    base = "Viral Snack Moment";
  }

  return base + " 🔥 #Shorts";
}

function generateDescription(title) {
  return `
${title} 😂🔥

Snack review meets Gen Z chaos.
Fashion + food + fun vibes only 💅🔥

Follow for more viral snack moments!

#Shorts #SnackReview #FoodReview #GenZ #Trending #ViralShorts 
#Reels #Foodie #Funny #OOTD #StyleReels #Spicy #StreetFood #FYP
`;
}

function getScheduleTime(index) {
  const now = new Date();

  let [hour, minute] = POST_TIMES[index].split(':');
  let scheduled = new Date();

  scheduled.setHours(parseInt(hour));
  scheduled.setMinutes(parseInt(minute));
  scheduled.setSeconds(0);

  if (scheduled <= now) {
    scheduled.setDate(scheduled.getDate() + 1);
  }

  return scheduled.toISOString();
}

async function uploadVideo(auth, filePath, fileName, index) {
  const youtube = google.youtube({ version: 'v3', auth });

  const title = generateTitle(fileName);
  const description = generateDescription(title);
  const publishTime = getScheduleTime(index);

  const res = await youtube.videos.insert({
    part: 'snippet,status',
    requestBody: {
      snippet: {
        title,
        description,
        categoryId: '22'
      },
      status: {
        privacyStatus: 'private',
        publishAt: publishTime
      }
    },
    media: {
      body: fs.createReadStream(filePath)
    }
  });

  console.log("Uploaded:", res.data.id);
  console.log("Scheduled:", publishTime);

  fs.renameSync(filePath, path.join(UPLOADED_FOLDER, fileName));
}

async function main() {
  const auth = await authorize();

  const files = fs.readdirSync(UPLOAD_FOLDER)
    .filter(f => f.endsWith('.mp4'))
    .slice(0, POST_TIMES.length);

  if (files.length === 0) {
    console.log("No videos found");
    return;
  }

  for (let i = 0; i < files.length; i++) {
    await uploadVideo(
      auth,
      path.join(UPLOAD_FOLDER, files[i]),
      files[i],
      i
    );
  }
}

main();