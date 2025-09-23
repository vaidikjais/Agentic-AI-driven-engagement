# TVS Credit Agentic Ticketing & Resolution Demo

A production-minded backend prototype for AI-powered customer service ticketing and resolution system. Features multilingual support, PII masking, RAG-based knowledge retrieval, and automated tool execution.

## 🚀 Features

- **Multilingual Support**: English, Hindi, Tamil, Telugu with automatic translation
- **PII Protection**: Automatic masking of sensitive information before AI processing
- **RAG Integration**: Qdrant vector database for SOP and knowledge retrieval
- **AI Classification**: OpenAI/Gemini integration for intent classification
- **Tool Orchestration**: Automated execution of payment, OTP, and reconciliation tools
- **Process Tracking**: Complete audit trail of all processing steps
- **Mock Mode**: Development mode that works without API keys

## 🏗️ Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Frontend      │    │   API Routes     │    │   Orchestrator  │
│   (Next.js)     │◄──►│   /api/message   │◄──►│   (Main Logic)  │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                                                        │
                       ┌────────────────────────────────┼────────────────────────────────┐
                       │                                │                                │
                       ▼                                ▼                                ▼
              ┌──────────────┐                ┌──────────────┐                ┌──────────────┐
              │ PII Masking  │                │ AI Client    │                │ RAG Client   │
              │ (Security)   │                │ (OpenAI/Gem) │                │ (Qdrant)     │
              └──────────────┘                └──────────────┘                └──────────────┘
                       │                                │                                │
                       ▼                                ▼                                ▼
              ┌──────────────┐                ┌──────────────┐                ┌──────────────┐
              │   MongoDB    │                │   Tools      │                │   Process    │
              │ (Persistence)│                │ (Payment/OTP)│                │   Events     │
              └──────────────┘                └──────────────┘                └──────────────┘
```

## 📋 Prerequisites

- Node.js 18+
- MongoDB 5.0+
- Qdrant (optional, runs in mock mode if unavailable)
- OpenAI API key (optional, uses mock mode if unavailable)

## 🛠️ Installation

1. **Clone and install dependencies:**

   ```bash
   git clone <repository-url>
   cd tvs
   npm install
   ```

2. **Set up environment variables:**

   ```bash
   cp env.example .env.local
   # Edit .env.local with your configuration
   ```

3. **Start infrastructure services:**

   ```bash
   # Using Docker (recommended for demo) - No Authentication Required
   docker run -d --name tvs-mongo -p 27017:27017 -v mongo_data:/data/db mongo:7.0 --noauth
   docker run -d --name qdrant-local -p 6333:6333 -v qdrant_storage:/qdrant/storage qdrant/qdrant:v1.7.0

   # Or using Docker Compose (includes --noauth automatically)
   docker compose up -d mongodb qdrant
   ```

4. **Seed demo data:**

   ```bash
   # Seed demo users (required for user selection feature)
   npm run seed:users

   # Or seed all demo data
   npm run seed
   ```

5. **Start development server:**
   ```bash
   npm run dev
   ```

## 🎯 Three-Scenario Demo

The system includes a high-accuracy demo with three deterministic scenarios:

### Demo Setup

1. **Seed demo data:**

   ```bash
   # Seed demo users first (required for user selection)
   npm run seed:users

   # Then seed all demo data
   npm run demo:setup
   ```

2. **Run demo scenarios:**

   ```bash
   npm run demo:scenarios
   ```

3. **Run complete demo (setup + scenarios):**
   ```bash
   npm run demo:full
   ```

### Demo Scenarios

- **Scenario A**: EMI Reconciliation (Auto-Resolve) - Hindi user with payment failure
- **Scenario B**: OTP Resend (Auto-Resolve) - English user requesting OTP
- **Scenario C**: EMI Change & Waiver (Escalation) - Tamil user with sensitive request

### Demo Features

- **Deterministic Processing**: Rule-based decision making for consistent results
- **PII Safety**: All sensitive data masked before processing
- **Idempotent Events**: No duplicate process events
- **Mock Tools**: Deterministic tool execution for demo reliability
- **Multilingual Support**: Responses in user's preferred language

## 🔧 Environment Variables

Create a `.env` file with the following variables:

```bash
# Database Configuration (No Authentication Required)
MONGO_URI=mongodb://localhost:27017/tvs_agentic
QDRANT_URL=http://localhost:6333

# AI Provider API Keys (optional - system works in mock mode without these)
OPENAI_API_KEY=sk-your-openai-api-key-here
GEMINI_API_KEY=your-gemini-api-key-here

# Decision Thresholds (0.0 to 1.0)
AUTO_RESOLVE_THRESHOLD=0.8
CLARIFY_THRESHOLD=0.6

# Development Mode
MOCK_MODE=false
NODE_ENV=development

# Optional: Custom Qdrant Collection Name
QDRANT_COLLECTION=tvs_sops
```

### 🔑 API Key Management

#### OpenAI API Key

1. Get your API key from [OpenAI Platform](https://platform.openai.com/api-keys)
2. Add to `.env` file: `OPENAI_API_KEY=sk-your-key-here`
3. **Security Best Practices:**
   - Never commit API keys to version control
   - Use environment variables in production
   - Rotate keys regularly
   - Monitor usage and set spending limits
   - Use separate keys for development/production

#### Gemini API Key (Optional)

1. Get your API key from [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Add to `.env` file: `GEMINI_API_KEY=your-key-here`
3. System falls back to OpenAI if Gemini is unavailable

#### Key Rotation Process

```bash
# 1. Generate new key in provider dashboard
# 2. Update .env file
# 3. Restart application
# 4. Verify functionality
# 5. Revoke old key after verification
```

## 🚀 Usage

### API Endpoints

#### POST `/api/message`

Process customer messages through the agentic system.

**Request:**

```json
{
  "request_id": "req-123", // optional
  "customer_id": "CUST-123",
  "channel": "web|whatsapp|sms",
  "lang": "auto|en|hi|ta|te",
  "text": "My EMI payment failed TXN123456 ₹1540"
}
```

**Response:**

```json
{
  "request_id": "req-xxx",
  "ticket_id": "TCK-xxx", // optional for auto-resolve
  "action": "auto_resolve|needs_human|clarify",
  "user_message": "I've successfully processed your request...",
  "status": "ok"
}
```

#### GET `/api/process?request_id=req-xxx`

Retrieve process events for a request.

**Response:**

```json
{
  "request_id": "req-xxx",
  "events": [
    {
      "step": "pii_masked",
      "status": "success",
      "detail": { "tokens_found": 2 },
      "ts": "2024-01-01T00:00:00.000Z"
    }
  ]
}
```

### Example Usage

```bash
# Test message processing
curl -X POST http://localhost:3000/api/message \
  -H "Content-Type: application/json" \
  -d '{
    "customer_id": "CUST-123",
    "channel": "web",
    "lang": "en",
    "text": "My payment failed for TXN123456 ₹1500"
  }'

# Get process events
curl "http://localhost:3000/api/process?request_id=req-xxx"
```

## 🧪 Testing

### Run Tests

```bash
# Seed demo users first (required for user selection tests)
npm run seed:users

# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run specific test file
npm test piiMask.test.js

# Run demo user selection tests
npm test -- tests/demoUserSelection.test.js --detectOpenHandles
```

### Test Coverage

```bash
# Generate coverage report
npm test -- --coverage
```

### Integration Testing

```bash
# Start services
docker compose up -d

# Run integration tests
npm test -- --testPathPattern=integration

# Clean up
docker compose down
```

## 🔒 Security Features

### PII Masking

The system automatically masks sensitive information before sending to AI services:

- **Transaction IDs**: `TXN123456` → `[TXN_1]`
- **Phone Numbers**: `9876543210` → `[PHONE_1]`
- **Amounts**: `₹1500` → `[AMOUNT_1]`
- **PAN Numbers**: `ABCDE1234F` → `[PAN_1]`
- **Email Addresses**: `user@example.com` → `[EMAIL_1]`

### Tool Execution Security

- PII is only restored server-side for tool execution
- All tool calls are logged for audit
- Sensitive actions require additional validation
- No raw PII is exposed to external services

## 🛠️ Development

### Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── message/route.js    # Main message processing
│   │   └── process/route.js    # Process events retrieval
│   └── page.js                 # Frontend landing page
├── lib/
│   ├── piiMask.js              # PII masking utilities
│   ├── aiClient.js             # AI provider abstraction
│   ├── rag.js                  # RAG/Qdrant integration
│   ├── mongoClient.js          # MongoDB operations
│   ├── orchestrator.js         # Main business logic
│   └── tools/                  # Tool implementations
│       ├── ToolBase.js
│       ├── PaymentGatewayTool.js
│       ├── OTPTool.js
│       └── ReconciliationTool.js
├── components/                 # Frontend components
└── tests/                      # Test files
```

### Adding New Tools

1. **Create tool class:**

```javascript
// src/lib/tools/NewTool.js
import ToolBase from "./ToolBase.js";

class NewTool extends ToolBase {
  constructor() {
    super("NewTool", "Description of new tool");
    this.requiredPermissions = ["new_tool_permission"];
    this.sensitiveActions = ["sensitive_action"];
  }

  async performAction(params, context) {
    // Implement tool logic
    return { success: true, result: "Tool executed" };
  }
}

export default NewTool;
```

2. **Register in orchestrator:**

```javascript
// src/lib/orchestrator.js
import NewTool from "./tools/NewTool.js";

// In constructor:
this.tools = {
  // ... existing tools
  newTool: new NewTool(),
};
```

3. **Add to decision logic:**

```javascript
// In determineTools method:
case 'NEW_INTENT':
  tools.push({
    tool: 'newTool',
    action: 'perform_action',
    params: { /* tool parameters */ }
  });
  break;
```

### Mock Mode Development

Enable mock mode for development without API keys:

```bash
# Set in .env
MOCK_MODE=true
```

Mock mode provides:

- Simulated AI responses
- Mock tool executions
- No external API calls
- Faster development iteration

## 📊 Monitoring & Observability

### Process Events

Every request generates a complete audit trail:

- PII masking results
- Translation status
- RAG retrieval results
- AI classification details
- Tool execution logs
- Decision reasoning

### Database Collections

- `tickets`: Customer tickets and status
- `process_events`: Step-by-step processing logs
- `tool_logs`: Tool execution history

### Logging

```javascript
// Process events are automatically logged
await mongoClient.appendProcessEvent(requestId, {
  step: "ai_classification",
  status: "success",
  detail: { intent: "PAYMENT_ISSUE", confidence: 0.85 },
});
```

## 🚀 Deployment

### MongoDB Compass Connection

To connect to the database using MongoDB Compass:

1. **Connection String:**

   ```
   mongodb://localhost:27017
   ```

2. **Database:**

   - Navigate to the `tvs_agentic` database
   - Collections: `tickets`, `process_events`, `tool_logs`, `users`, `transactions`

3. **No Authentication Required:**
   - Leave username and password fields empty
   - Connection should work immediately

### Production Checklist

- [ ] Set `NODE_ENV=production`
- [ ] Configure production MongoDB
- [ ] Set up Qdrant cluster
- [ ] Add API keys to environment
- [ ] Set `MOCK_MODE=false`
- [ ] Configure monitoring
- [ ] Set up log aggregation
- [ ] Test all endpoints
- [ ] Verify PII masking
- [ ] Run integration tests

### Docker Deployment

```dockerfile
# Dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

### Environment-Specific Configs

```bash
# Production
AUTO_RESOLVE_THRESHOLD=0.85
CLARIFY_THRESHOLD=0.65
MOCK_MODE=false

# Staging
AUTO_RESOLVE_THRESHOLD=0.7
CLARIFY_THRESHOLD=0.5
MOCK_MODE=false

# Development
AUTO_RESOLVE_THRESHOLD=0.8
CLARIFY_THRESHOLD=0.6
MOCK_MODE=true
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Add tests for new functionality
4. Ensure all tests pass
5. Submit a pull request

### Code Standards

- Use ESLint configuration
- Write unit tests for new features
- Follow existing code patterns
- Document public APIs
- Handle errors gracefully

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Troubleshooting

### Common Issues

**MongoDB Connection Failed**

```bash
# Check if MongoDB is running
mongosh --eval "db.adminCommand('ping')"

# Check connection string
echo $MONGO_URI
```

**Qdrant Connection Failed**

```bash
# Check Qdrant status
curl http://localhost:6333/collections

# System will fall back to mock mode
```

**API Key Issues**

```bash
# Test OpenAI key
curl -H "Authorization: Bearer $OPENAI_API_KEY" \
  https://api.openai.com/v1/models

# System will use mock mode if key is invalid
```

**PII Masking Not Working**

```bash
# Run PII tests
npm test piiMask.test.js

# Check test output for specific failures
```

### Debug Mode

```bash
# Enable debug logging
DEBUG=tvs:* npm run dev

# Check specific components
DEBUG=tvs:orchestrator npm run dev
DEBUG=tvs:pii npm run dev
```

## 📞 Support

For issues and questions:

1. Check the troubleshooting section
2. Review test cases for examples
3. Check process events for debugging
4. Enable debug logging
5. Create an issue with logs and steps to reproduce

## 💬 Chat Demo

The application includes a full-featured chat interface for testing the agentic ticketing system.

### Running the Chat Demo

1. **Start the development server:**

```bash
npm run dev
```

2. **Open the chat interface:**

   - Navigate to `http://localhost:3000/chat`
   - Or click "User Demo" from the homepage

3. **Demo the system:**
   - Send sample messages using the quick-action buttons
   - Try different languages (Hindi, Tamil, Telugu)
   - Watch the process timeline update in real-time
   - View masked PII tokens in the timeline

## 👥 Demo: User Selection

The system now includes a demo user selection feature that allows presenters to simulate different user personas with specific transaction histories and language preferences.

### Demo User Selection Features

- **Three Demo Users**: Pre-seeded users with different profiles and transaction histories
- **User Mapping**: Automatic mapping by userId or phone number extraction
- **Session Management**: Persistent user selection across chat sessions
- **PII Safety**: Masked phone numbers in UI, secure backend processing

### Demo Users

1. **Ramesh Kumar (U1001)**

   - Phone: +91 98**\***10 (masked)
   - Language: Hindi
   - Transaction: TXN123456 (₹1,540 EMI failure)

2. **Jyoti Sharma (U1002)**

   - Phone: +91 98**\***78 (masked)
   - Language: English
   - Profile: Standard user

3. **Prakash Reddy (U1003)**
   - Phone: +91 98**\***33 (masked)
   - Language: Tamil
   - Profile: Regional user

### Using Demo User Selection

1. **Access Demo Selection:**

   - Navigate to `http://localhost:3000/demo`
   - View the three demo users with masked phone numbers

2. **Select a User:**

   - Click "Start Chat as [User Name]" for any user
   - System automatically navigates to chat with user context

3. **Chat as Selected User:**

   - Chat interface shows "Acting as [User Name]" badge
   - All messages automatically include userId for backend mapping
   - Process timeline shows user_mapping events

4. **Switch Users:**
   - Click "Switch User" to return to demo selection
   - Session is cleared and you can select a different user

### Backend User Mapping

The system supports multiple user mapping methods:

- **Direct userId**: When userId is provided in request
- **Phone extraction**: When phone number is found in message text
- **Ambiguous handling**: Returns 409 with candidate users for disambiguation
- **No mapping**: Proceeds without user context when no mapping found

### API Endpoints

- `GET /api/demo/users` - Returns demo users with masked phone numbers
- `POST /api/message` - Accepts optional userId parameter for user mapping

### Process Timeline Events

The system logs user mapping events in the process timeline:

- `user_mapping` - Shows mapping method (userId/phone/none) and mapped user ID
- All subsequent steps can access mapped user context
- Entity validation uses mapped user's transaction history

### Chat Features

- **WhatsApp-style Interface**: Clean, mobile-first chat design
- **Multilingual Support**: Auto-detect or manually select language
- **Quick Actions**: Pre-built message templates for common queries
- **Real-time Process Timeline**: Live view of backend processing steps
- **PII Protection**: All sensitive data is masked in the timeline
- **Mock Mode Indicator**: Shows when running in development mode

### Sample Messages to Try

```
English: "My EMI payment failed for TXN123456 ₹1500"
Hindi: "मेरी EMI failed TXN123456 ₹1,540"
Tamil: "என் EMI payment failed TXN789012 ₹2000"
Telugu: "నా EMI payment failed TXN345678 ₹2500"
```

### Process Timeline

The right panel shows real-time processing steps:

- **PII Masking**: Shows how sensitive data is protected
- **Translation**: Language detection and translation
- **RAG Retrieval**: Knowledge base search results
- **Intent Detection**: AI classification with confidence scores
- **Tool Execution**: Backend tool calls and results
- **Decision Making**: Final action determination

### Mobile Experience

- Chat interface is fully responsive
- Process timeline can be toggled on mobile
- Touch-friendly quick action buttons
- Optimized for small screens

---

**Built with ❤️ for TVS Credit Agentic Ticketing Demo**
