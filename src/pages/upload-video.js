import React, {
  useRef,
  useMemo,
  useState,
  useEffect,
} from 'react';
import PropTypes from 'prop-types';
import {
  Form,
  FormField,
  Container,
  Button,
} from 'semantic-ui-react';
import { navigate } from 'gatsby';

import Layout from '../components/Layout';
import SEO from '../components/SEO';
import Title from '../components/Title';
import Paragraph from '../components/Paragraph';
import useIntroData from '../hooks/useIntroData';
import { readUploadPassword, uploadVideo } from '../delivery';

const UploadForm = ({ location }) => {
  const fileInputRef = useRef(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [retryFile, setRetryFile] = useState(null);
  const passwordRef = useRef(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const introId = useMemo(() => {
    const params = new URLSearchParams(location.search);
    return params.get('intro');
  }, [location]);

  const {
    intro,
    introData,
  } = useIntroData(introId, {
    onNotFound: () => {
      navigate('/');
    },
  });

  useEffect(() => {
    setPassword(readUploadPassword(window));
  }, []);

  const submitVideo = async (file) => {
    if (!file || !password || success || loading) return;
    setError('');
    setLoading(true);
    try {
      await uploadVideo(window.fetch.bind(window), process.env.GATSBY_KASSEL_API_URL,
        introId, password, file);
      setSuccess(true);
      setRetryFile(null);
      setPassword('');
    } catch (uploadError) {
      setRetryFile(file);
      if (uploadError.unauthorized) {
        setPassword('');
        setError('Please check your upload password and try again.');
      } else {
        setError('Upload failed. Check your connection and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!loading && error && !password && passwordRef.current) passwordRef.current.focus();
  }, [loading, error, password]);

  if (!introData) {
    return null;
  }

  return (
    <Layout>
      <SEO
        title="Upload Video"
        meta={[{ name: 'referrer', content: 'no-referrer' }, {
          property: 'og:url',
          content: 'https://kassellabs.io/',
        }]}
      />
      <Container text>
        <Title style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          Upload Video:
        </Title>
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <video
            src={intro.quickPreview}
            alt={intro.title}
            muted
            autoPlay
            loop
            playsInline
            style={{
              height: '200px',
            }}
          />
        </div>
        <Form
          onSubmit={(event) => {
            event.preventDefault();
            if (loading || success || !password) return;
            if (retryFile) submitVideo(retryFile);
            else fileInputRef.current.click();
          }}
        >
          <FormField>
            {/* eslint-disable-next-line */}
            <label htmlFor="intro-name">Type:</label>
            <input
              id="intro-name"
              type="text"
              value={intro.title}
              disabled
              style={{
                borderColor: 'black',
                color: 'black',
                opacity: 1,
                background: '#ddd',
              }}
            />
          </FormField>
          {intro.optionals.map((field) => {
            const isChecked = Boolean(introData.optionals.some((o) => o === field.id));
            if (!isChecked) {
              return null;
            }

            return (
              <div key={field.id} className="field" style={{ opacity: 1 }}>
                <div className="ui checked checkbox">
                  <input
                    id={field.id}
                    readOnly
                    type="checkbox"
                    checked
                    disabled
                    style={{ opacity: '1 !important' }}
                  />
                  <label htmlFor={field.id} style={{ opacity: 1 }}>
                    { field.label }
                  </label>
                </div>
              </div>
            );
          })}
          {intro.fields.map((field) => {
            if (field.type === 'text') {
              return (
                <FormField
                  key={field.id}
                >
                  <label htmlFor={field.id}>{ field.label }</label>
                  <input
                    id={field.id}
                    type="text"
                    required={field.required}
                    maxLength={field.maxLength}
                    placeholder={field.placeholder}
                    value={introData[field.id] || ''}
                    disabled
                    style={{
                      borderColor: 'black',
                      color: 'black',
                      opacity: 1,
                      background: '#ddd',
                    }}
                  />
                </FormField>
              );
            }

            return null;
          })}
          {!success && (
            <FormField>
              <label htmlFor="upload-password">
                Upload password
                <input
                  id="upload-password"
                  ref={passwordRef}
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  disabled={loading}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>
            </FormField>
          )}
          {error && <p role="alert">{error}</p>}
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
          >
            <Button
              id="upload-button"
              primary
              size="huge"
              loading={loading}
              type="submit"
              disabled={!password || loading || success}
            >
              {retryFile ? 'Retry upload' : 'Upload'}
            </Button>
            {retryFile && !loading && (
              <Button type="button" onClick={() => fileInputRef.current.click()}>
                Choose another video
              </Button>
            )}
            {success && (
              <Paragraph>
                Thanks! Your video has been received.
              </Paragraph>
            )}
          </div>
        </Form>
        <input
          ref={fileInputRef}
          type="file"
          hidden
          accept=".mp4"
          onChange={(event) => {
            const [file] = event.target.files;
            // eslint-disable-next-line no-param-reassign
            event.target.value = '';
            submitVideo(file);
          }}
        />
      </Container>
    </Layout>
  );
};

// Reset password, file and pending state when navigating between intros.
const PurchasePage = ({ location }) => <UploadForm key={location.search} location={location} />;

UploadForm.propTypes = {
  location: PropTypes.object,
};

PurchasePage.propTypes = UploadForm.propTypes;

export default PurchasePage;
