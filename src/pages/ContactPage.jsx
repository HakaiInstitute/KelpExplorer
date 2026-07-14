import { useState } from "react";
import {
  Box,
  Typography,
  Container,
  TextField,
  Button,
  Link,
} from "@mui/material";
import EmailIcon from "@mui/icons-material/Email";
import GroupsIcon from "@mui/icons-material/Groups";
import PublicIcon from "@mui/icons-material/Public";
import "./ContactPage.css";

const CONTACT_EMAIL = "data@hakai.org";

const infoCards = [
  {
    icon: GroupsIcon,
    title: "Research Collaboration",
    body: "Interested in collaborating on kelp forest mapping and monitoring, or contributing data to KelpExplorer? We'd love to hear from you.",
  },
  {
    icon: PublicIcon,
    title: "Data & Access Requests",
    body: "Questions about our satellite, aircraft, and drone datasets, or requests for data products, can be directed to the KelpExplorer team.",
  },
  {
    icon: EmailIcon,
    title: "General Inquiries",
    body: (
      <>
        For all other questions about KelpExplorer, reach us directly at{" "}
        <Link
          href={`mailto:${CONTACT_EMAIL}`}
          sx={{ color: "#0f766e", fontWeight: 600, textDecoration: "none" }}
        >
          {CONTACT_EMAIL}
        </Link>
        .
      </>
    ),
  },
];

const ContactPage = () => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const [submitStatus, setSubmitStatus] = useState("");

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    // Opens the user's email client pre-filled with the form contents
    const mailtoLink = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
      formData.subject,
    )}&body=${encodeURIComponent(
      `Name: ${formData.name}\nEmail: ${formData.email}\n\nMessage:\n${formData.message}`,
    )}`;
    window.location.href = mailtoLink;

    setSubmitStatus("Opening your email client...");
    setTimeout(() => setSubmitStatus(""), 3000);
  };

  return (
    <div className="contact-page scrollable-container">
      <Container maxWidth="xl" sx={{ mt: "20px", pb: 6 }}>
        {/* Header */}
        <Box sx={{ textAlign: "center", py: 6 }}>
          <Typography
            variant="h2"
            sx={{
              fontSize: "3rem",
              fontWeight: 800,
              background: "linear-gradient(135deg, #0f766e 0%, #134e4a 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
              mb: 2,
            }}
          >
            Contact Us
          </Typography>
          <Typography
            variant="h6"
            sx={{
              fontSize: "1.25rem",
              color: "#475569",
              lineHeight: 1.8,
              maxWidth: "900px",
              mx: "auto",
              mt: 3,
            }}
          >
            Get in touch with the KelpExplorer team about kelp forest data,
            research collaboration, or general questions about the project.
          </Typography>
        </Box>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
            gap: 4,
            alignItems: "start",
          }}
        >
          {/* Info column */}
          <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
            {infoCards.map(({ icon: Icon, title, body }) => (
              <Box
                key={title}
                sx={{
                  backgroundColor: "white",
                  borderRadius: 2,
                  boxShadow: "0 10px 40px rgba(0, 0, 0, 0.08)",
                  p: 4,
                  display: "flex",
                  gap: 2,
                }}
              >
                <Box
                  sx={{
                    flexShrink: 0,
                    width: 48,
                    height: 48,
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background:
                      "linear-gradient(135deg, #0f766e 0%, #134e4a 100%)",
                  }}
                >
                  <Icon sx={{ color: "white" }} />
                </Box>
                <Box>
                  <Typography
                    variant="h6"
                    sx={{
                      fontWeight: 700,
                      color: "#134e4a",
                      fontSize: "1.25rem",
                      mb: 0.75,
                    }}
                  >
                    {title}
                  </Typography>
                  <Typography
                    sx={{ color: "#475569", fontSize: "1rem", lineHeight: 1.7 }}
                  >
                    {body}
                  </Typography>
                </Box>
              </Box>
            ))}
          </Box>

          {/* Form column */}
          <Box
            sx={{
              backgroundColor: "white",
              borderRadius: 2,
              boxShadow: "0 10px 40px rgba(0, 0, 0, 0.08)",
              p: 4,
            }}
          >
            <Typography
              variant="h4"
              sx={{
                fontSize: "1.75rem",
                fontWeight: 700,
                color: "#134e4a",
                mb: 3,
              }}
            >
              Send us a Message
            </Typography>

            <Box
              component="form"
              onSubmit={handleSubmit}
              sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}
            >
              <TextField
                label="Name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                fullWidth
              />
              <TextField
                label="Email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                required
                fullWidth
              />
              <TextField
                label="Subject"
                name="subject"
                value={formData.subject}
                onChange={handleChange}
                required
                fullWidth
              />
              <TextField
                label="Message"
                name="message"
                value={formData.message}
                onChange={handleChange}
                required
                fullWidth
                multiline
                minRows={5}
              />

              <Button
                type="submit"
                variant="contained"
                sx={{
                  alignSelf: "flex-start",
                  textTransform: "none",
                  fontWeight: 600,
                  fontSize: "1rem",
                  px: 4,
                  py: 1.25,
                  borderRadius: 2,
                  background:
                    "linear-gradient(135deg, #0f766e 0%, #134e4a 100%)",
                  "&:hover": {
                    background:
                      "linear-gradient(135deg, #0c655e 0%, #0f3f3b 100%)",
                  },
                }}
              >
                Send Message
              </Button>

              {submitStatus && (
                <Typography
                  sx={{
                    color: "#0f766e",
                    backgroundColor: "rgba(15, 118, 110, 0.08)",
                    border: "1px solid rgba(15, 118, 110, 0.2)",
                    borderRadius: 1.5,
                    p: 1.5,
                    textAlign: "center",
                    fontWeight: 500,
                  }}
                >
                  {submitStatus}
                </Typography>
              )}
            </Box>
          </Box>
        </Box>
      </Container>
    </div>
  );
};

export default ContactPage;
