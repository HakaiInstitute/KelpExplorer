import { useState } from 'react';

import { CONTACT_FORM_ACTION, CONTACT_FORM_FIELDS } from '../utils/contact';

const EMPTY_VALUES = { name: '', email: '', subject: '', message: '' };

function ContactForm() {
  const [values, setValues] = useState(EMPTY_VALUES);
  // idle | sending | sent | error
  const [status, setStatus] = useState('idle');

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((previous) => ({ ...previous, [name]: value }));
    // Clear a stale outcome message as soon as the user starts a new one, but
    // leave "sending" alone: the fields stay editable while the request is in
    // flight, and dropping to "idle" here would re-enable the submit button.
    setStatus((previous) => (previous === 'sending' ? previous : 'idle'));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (status === 'sending') return;
    setStatus('sending');

    const body = new URLSearchParams();
    Object.entries(CONTACT_FORM_FIELDS).forEach(([key, field]) => {
      body.append(field, values[key]);
    });

    try {
      // Google Forms sends no CORS headers, so this has to be a no-cors post.
      // The response is opaque — a request that resolves is the only success
      // signal available, and only network failures surface as errors.
      await fetch(CONTACT_FORM_ACTION, {
        method: 'POST',
        mode: 'no-cors',
        body,
      });
      setValues(EMPTY_VALUES);
      setStatus('sent');
    } catch {
      setStatus('error');
    }
  };

  const isSending = status === 'sending';

  return (
    <form className="contact-form" onSubmit={handleSubmit}>
      <div className="contact-form-row">
        <div className="contact-form-field">
          <label className="contact-form-label" htmlFor="contact-name">
            Name
          </label>
          <input
            className="contact-form-input"
            id="contact-name"
            name="name"
            type="text"
            autoComplete="name"
            value={values.name}
            onChange={handleChange}
            required
          />
        </div>

        <div className="contact-form-field">
          <label className="contact-form-label" htmlFor="contact-email">
            Email
          </label>
          <input
            className="contact-form-input"
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            value={values.email}
            onChange={handleChange}
            required
          />
        </div>
      </div>

      <div className="contact-form-field">
        <label className="contact-form-label" htmlFor="contact-subject">
          Subject
        </label>
        <input
          className="contact-form-input"
          id="contact-subject"
          name="subject"
          type="text"
          value={values.subject}
          onChange={handleChange}
          required
        />
      </div>

      <div className="contact-form-field">
        <label className="contact-form-label" htmlFor="contact-message">
          Message
        </label>
        <textarea
          className="contact-form-input contact-form-textarea"
          id="contact-message"
          name="message"
          rows={5}
          value={values.message}
          onChange={handleChange}
          required
        />
      </div>

      <div className="contact-form-actions">
        <button className="contact-form-submit" type="submit" disabled={isSending}>
          {isSending ? 'Sending…' : 'Send message'}
        </button>
        <p className="contact-form-status" role="status" aria-live="polite">
          {status === 'sent' && 'Thanks — your message has been sent.'}
          {status === 'error' &&
            'Something went wrong sending your message. Please email us instead.'}
        </p>
      </div>
    </form>
  );
}

export default ContactForm;
